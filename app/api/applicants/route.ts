import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { syncApplicantToGoogleSheets } from "@/lib/googleSheets";
import { withBasePath } from "@/lib/appConfig";
import { requireDashboardAdmin } from "@/lib/apiAuth";

// GET /api/applicants - Fetch applicants with optional filters
export async function GET(req: NextRequest) {
  try {
    const auth = await requireDashboardAdmin(req);
    if (!auth.ok) return auth.response!;
    const { searchParams } = new URL(req.url);
    const dept = searchParams.get("dept");
    const stage = searchParams.get("stage");
    const role = searchParams.get("role");

    let sql = `
      SELECT 
        id, ref, name, email, phone, age, gender, city, mumbai,
        role, dept, stage, applied_at as "appliedAt",
        total, rel, ctc, ectc, notice, buyout, joining, negotiable,
        lastco, lastdes, langs,
        COALESCE(NULLIF(resume_url, ''), CASE WHEN resume_data IS NOT NULL THEN '${withBasePath("/api/resume/")}' || id ELSE NULL END) as "resumeUrl",
        resume_name as "resumeName",
        portfolio, linkedin, instagram, why, admire, problem, source, referral,
        score, notes, ai_summary as "aiSummary", ai_rationale as "aiRationale",
        custom, rej_at as "rejAt", hired_at as "hiredAt", hired_after as "hiredAfter",
        updated_at as "updatedAt"
      FROM applicants
      WHERE 1=1
    `;
    const params: any[] = [];

    if (dept && dept !== "All") {
      params.push(dept);
      sql += ` AND dept = $${params.length}`;
    }

    if (stage && stage !== "All") {
      params.push(stage);
      sql += ` AND stage = $${params.length}`;
    }

    if (role) {
      params.push(role);
      sql += ` AND role = $${params.length}`;
    }

    sql += ` ORDER BY applied_at DESC;`;

    const rows = await query(sql, params);

    return NextResponse.json({
      success: true,
      count: rows.length,
      applicants: rows,
    });
  } catch (err: any) {
    console.error("GET /api/applicants error:", err);
    return NextResponse.json(
      { error: "Database error fetching applicants", details: err.message },
      { status: 500 }
    );
  }
}

// PATCH /api/applicants - Update applicant stage, notes, or score
export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireDashboardAdmin(req);
    if (!auth.ok) return auth.response!;
    const body = await req.json();
    const { id, stage, note, score, aiSummary, aiRationale } = body;

    if (!id) {
      return NextResponse.json({ error: "Applicant id is required" }, { status: 400 });
    }

    // Check applicant exists
    const existing = await queryOne(`SELECT * FROM applicants WHERE id = $1;`, [id]);
    if (!existing) {
      return NextResponse.json({ error: "Applicant not found" }, { status: 404 });
    }

    const updates: string[] = ["updated_at = CURRENT_TIMESTAMP"];
    const params: any[] = [id];

    if (stage) {
      params.push(stage);
      updates.push(`stage = $${params.length}`);

      if (stage === "Hired") {
        updates.push(`hired_at = CURRENT_TIMESTAMP`);
      }
    }

    if (score) {
      params.push(JSON.stringify(score));
      updates.push(`score = $${params.length}`);
    }

    if (aiSummary !== undefined) {
      params.push(aiSummary);
      updates.push(`ai_summary = $${params.length}`);
    }

    if (aiRationale !== undefined) {
      params.push(aiRationale);
      updates.push(`ai_rationale = $${params.length}`);
    }

    if (note) {
      // Append note to JSONB array
      const newNote = {
        text: note.text || String(note),
        by: note.by || "Team Member",
        at: new Date().toISOString(),
      };
      params.push(JSON.stringify(newNote));
      updates.push(`notes = COALESCE(notes, '[]'::jsonb) || $${params.length}::jsonb`);
    }

    const updateSql = `
      UPDATE applicants
      SET ${updates.join(", ")}
      WHERE id = $1
      RETURNING *;
    `;

    const updated = await queryOne(updateSql, params);

    if (updated) {
      // Automatically keep Google Sheet in sync with database updates
      syncApplicantToGoogleSheets({
        ref: updated.ref,
        applied_at: updated.applied_at ? new Date(updated.applied_at).toISOString() : new Date().toISOString(),
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        city: updated.city,
        mumbai: updated.mumbai || "Yes",
        dept: updated.dept || "Creative Team",
        role_title: updated.role_title || updated.role || "",
        stage: updated.stage || "New",
        notice: updated.notice || "30 days",
        joining: updated.joining || null,
        buyout: updated.buyout || "No",
        total_exp: Number(updated.total || 0),
        rel_exp: Number(updated.rel || 0),
        ctc: Number(updated.ctc || 0),
        ectc: Number(updated.ectc || 0),
        negotiable: updated.negotiable || null,
        lastco: updated.lastco || null,
        lastdes: updated.lastdes || null,
        langs: Array.isArray(updated.langs) ? updated.langs.join(", ") : String(updated.langs || ""),
        resume_name: updated.resume_name || null,
        resume_url: updated.resume_url || null,
        portfolio: updated.portfolio || null,
        linkedin: updated.linkedin || null,
        instagram: updated.instagram || null,
        why: updated.why || null,
        admire: updated.admire || null,
        problem: updated.problem || null,
        brand_improvement:
          updated.custom?.cmxdap9al ||
          updated.custom?.["If you had the opportunity to improve something about this brand, what changes or suggestions would you bring in, and how do you think they would make a difference?"] ||
          null,
        source: updated.source || "Website",
        referral: updated.referral || null,
        notes: Array.isArray(updated.notes) && updated.notes.length > 0 ? updated.notes[updated.notes.length - 1]?.text : "",
      }).catch((err) => console.error("Sheet sync error on patch:", err));
    }

    return NextResponse.json({
      success: true,
      applicant: updated,
    });
  } catch (err: any) {
    console.error("PATCH /api/applicants error:", err);
    return NextResponse.json(
      { error: "Database error updating applicant", details: err.message },
      { status: 500 }
    );
  }
}
