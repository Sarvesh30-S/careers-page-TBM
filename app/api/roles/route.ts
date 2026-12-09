import { NextRequest, NextResponse } from "next/server";
import { getRolesFromDb, upsertRoleInDb } from "@/lib/roles";
import { requireDashboardAdmin } from "@/lib/apiAuth";
import type { Role } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const roles = await getRolesFromDb();
    return NextResponse.json(
      { success: true, roles },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Database error";
    console.error("GET /api/roles error:", err);
    return NextResponse.json(
      { error: "Database error fetching roles", details: message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireDashboardAdmin(req);
    if (!auth.ok) return auth.response!;
    const role = (await req.json()) as Role;
    if (!role?.id || !role?.title || !["Open", "On Hold", "Closed"].includes(role.status)) {
      return NextResponse.json({ error: "Invalid role payload" }, { status: 400 });
    }
    const saved = await upsertRoleInDb(role);
    return NextResponse.json({ success: true, role: saved });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Database error";
    console.error("POST /api/roles error:", err);
    return NextResponse.json(
      { error: "Database error saving role", details: message },
      { status: 500 }
    );
  }
}
