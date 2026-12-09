import { query } from "@/lib/db";
import { ROLES as DEFAULT_ROLES } from "@/data/data";
import type { Role } from "@/types";

interface DbRoleRow {
  id: string;
  title: string;
  dept: string;
  type: string;
  exp_min: number | null;
  exp_max: number | null;
  pay: string | null;
  status: "Open" | "On Hold" | "Closed";
  problem: string | null;
  data: Partial<Role> | null;
}

let columnEnsured = false;

async function ensureRoleDataColumn() {
  if (columnEnsured) return;
  await query(`ALTER TABLE roles ADD COLUMN IF NOT EXISTS data JSONB;`);
  columnEnsured = true;
}

function rowToRole(row: DbRoleRow): Role {
  const fallback = DEFAULT_ROLES.find((r) => r.id === row.id);
  const base = {
    ...(fallback ?? {}),
    ...(row.data ?? {}),
  } as Partial<Role>;

  const expMin = row.exp_min ?? base.exp?.[0] ?? 0;
  const expMax = row.exp_max ?? base.exp?.[1] ?? expMin;

  return {
    id: row.id,
    title: row.title || base.title || row.id,
    dept: row.dept || base.dept || "Creative Team",
    type: row.type || base.type || "Full-time",
    exp: [expMin, expMax],
    pay: row.pay ?? base.pay ?? "",
    status: row.status === "Closed" ? "Closed" : row.status === "On Hold" ? "On Hold" : "Open",
    problem: row.problem ?? base.problem ?? "",
    location: base.location ?? "Lower Parel, Mumbai",
    resp: base.resp ?? [],
    must: base.must ?? [],
    nice: base.nice ?? [],
    metrics: base.metrics ?? "",
    keys: base.keys ?? [],
    langs: base.langs ?? [],
    ...base,
    // Ensure authoritative DB columns always win
    ...(row.status ? { status: row.status } : {}),
    ...(row.title ? { title: row.title } : {}),
    ...(row.dept ? { dept: row.dept } : {}),
    ...(row.type ? { type: row.type } : {}),
    ...(row.pay !== null ? { pay: row.pay } : {}),
    ...(row.problem !== null ? { problem: row.problem } : {}),
  };
}

export async function getRolesFromDb(): Promise<Role[]> {
  await ensureRoleDataColumn();
  const rows = await query<DbRoleRow>(
    `SELECT id, title, dept, type, exp_min, exp_max, pay, status, problem, data
     FROM roles
     ORDER BY created_at ASC;`
  );

  if (rows.length === 0) {
    for (const r of DEFAULT_ROLES) {
      await upsertRoleInDb(r);
    }
    return DEFAULT_ROLES;
  }

  const dbRoles = rows.map(rowToRole);
  const seen = new Set(dbRoles.map((r) => r.id));
  const missingDefaults = DEFAULT_ROLES.filter((r) => !seen.has(r.id));
  return [...dbRoles, ...missingDefaults];
}

export async function upsertRoleInDb(role: Role): Promise<Role> {
  await ensureRoleDataColumn();
  const expMin = Array.isArray(role.exp) ? role.exp[0] ?? 0 : 0;
  const expMax = Array.isArray(role.exp) ? role.exp[1] ?? expMin : expMin;

  await query(
    `
    INSERT INTO roles (id, title, dept, type, exp_min, exp_max, pay, status, problem, data)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
    ON CONFLICT (id) DO UPDATE
      SET title = EXCLUDED.title,
          dept = EXCLUDED.dept,
          type = EXCLUDED.type,
          exp_min = EXCLUDED.exp_min,
          exp_max = EXCLUDED.exp_max,
          pay = EXCLUDED.pay,
          status = EXCLUDED.status,
          problem = EXCLUDED.problem,
          data = EXCLUDED.data;
    `,
    [
      role.id,
      role.title,
      role.dept,
      role.type || "Full-time",
      expMin,
      expMax,
      role.pay || "",
      role.status,
      role.problem || "",
      JSON.stringify(role),
    ]
  );
  return role;
}
