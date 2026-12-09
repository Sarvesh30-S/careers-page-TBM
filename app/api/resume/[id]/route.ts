import { NextRequest, NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { requireDashboardAdmin } from "@/lib/apiAuth";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireDashboardAdmin(req);
    if (!auth.ok) return auth.response!;
    const { id } = await context.params;
    const isPortfolio = req.nextUrl.searchParams.get("kind") === "portfolio";
    const row = await queryOne<{
      resume_name: string | null;
      resume_type: string | null;
      resume_data: string | null;
      portfolio_name: string | null;
      portfolio_type: string | null;
      portfolio_data: string | null;
    }>(
      `SELECT resume_name, resume_type, resume_data, portfolio_name, portfolio_type, portfolio_data
       FROM applicants
       WHERE id = $1 OR ref = $1
       LIMIT 1;`,
      [id]
    );

    const fileData = isPortfolio ? row?.portfolio_data : row?.resume_data;
    const fileType = isPortfolio ? row?.portfolio_type : row?.resume_type;
    const fileName = isPortfolio ? row?.portfolio_name : row?.resume_name;

    if (!row || !fileData) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const parts = fileData.split(",");
    const base64 = parts.length > 1 ? parts[1] : parts[0];
    const buffer = Buffer.from(base64, "base64");
    const mime = fileType || "application/pdf";
    const safeName = (fileName || "file.pdf").replace(/["\r\n]/g, "_");

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Content-Length": String(buffer.length),
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Database error";
    console.error("GET /api/resume/[id] error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
