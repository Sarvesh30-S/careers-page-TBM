import { NextRequest, NextResponse } from "next/server";
import { getDepartmentsFromDb, saveDepartmentsToDb } from "@/lib/departments";
import { requireDashboardAdmin } from "@/lib/apiAuth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const departments = await getDepartmentsFromDb();
    return NextResponse.json(
      { success: true, departments },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Database error";
    console.error("GET /api/departments error:", err);
    return NextResponse.json(
      { error: "Database error fetching departments", details: message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireDashboardAdmin(req);
    if (!auth.ok) return auth.response!;
    const body = await req.json();
    const departments = Array.isArray(body) ? body : body?.departments;
    if (!Array.isArray(departments)) {
      return NextResponse.json({ error: "Invalid departments payload" }, { status: 400 });
    }
    const saved = await saveDepartmentsToDb(departments);
    return NextResponse.json({ success: true, departments: saved });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Database error";
    console.error("POST /api/departments error:", err);
    return NextResponse.json(
      { error: "Database error saving departments", details: message },
      { status: 500 }
    );
  }
}
