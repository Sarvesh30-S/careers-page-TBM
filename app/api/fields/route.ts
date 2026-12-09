import { NextRequest, NextResponse } from "next/server";
import { getFieldsFromDb, saveFieldsToDb } from "@/lib/fields";
import { requireDashboardAdmin } from "@/lib/apiAuth";
import type { FormField } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const fields = await getFieldsFromDb();
    return NextResponse.json(
      { success: true, fields },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Database error";
    console.error("GET /api/fields error:", err);
    return NextResponse.json(
      { error: "Database error fetching fields", details: message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireDashboardAdmin(req);
    if (!auth.ok) return auth.response!;
    const body = await req.json();
    const fields = Array.isArray(body) ? (body as FormField[]) : (body?.fields as FormField[]);
    if (!Array.isArray(fields) || fields.length === 0) {
      return NextResponse.json({ error: "Invalid fields payload" }, { status: 400 });
    }
    const saved = await saveFieldsToDb(fields);
    return NextResponse.json({ success: true, fields: saved });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Database error";
    console.error("POST /api/fields error:", err);
    return NextResponse.json(
      { error: "Database error saving fields", details: message },
      { status: 500 }
    );
  }
}
