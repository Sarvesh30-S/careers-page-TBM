import { query, queryOne } from "@/lib/db";
import { DEPTS as DEFAULT_DEPTS } from "@/data/data";

export async function getDepartmentsFromDb(): Promise<string[]> {
  const row = await queryOne<{ value: string[] }>(
    `SELECT value FROM app_settings WHERE key = 'departments' LIMIT 1;`
  );
  if (!row || !Array.isArray(row.value) || row.value.length === 0) {
    const initial = [...DEFAULT_DEPTS];
    await saveDepartmentsToDb(initial);
    return initial;
  }
  return row.value;
}

export async function saveDepartmentsToDb(departments: string[]): Promise<string[]> {
  const cleaned = Array.from(
    new Set(departments.map((d) => String(d).trim()).filter(Boolean))
  );
  await query(
    `
    INSERT INTO app_settings (key, value, updated_at)
    VALUES ('departments', $1::jsonb, CURRENT_TIMESTAMP)
    ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value,
          updated_at = CURRENT_TIMESTAMP;
    `,
    [JSON.stringify(cleaned)]
  );
  return cleaned;
}
