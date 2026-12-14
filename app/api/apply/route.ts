import { NextRequest, NextResponse } from "next/server";
import pool, { query } from "@/lib/db";
import { syncApplicantToGoogleSheets } from "@/lib/googleSheets";
import { withBasePath } from "@/lib/appConfig";
import { getFieldsFromDb } from "@/lib/fields";

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();

    if (!data.name || !data.email || !data.phone || !data.role) {
      return NextResponse.json(
        { error: "Missing required fields (name, email, phone, role)" },
        { status: 400 }
      );
    }

    // Enforce resume file upload server-side when resume field is enabled and required
    const fields = await getFieldsFromDb().catch(() => []);
    const resumeField = fields.find((f) => f.id === "resume");
    if (resumeField?.on && resumeField?.required && !data.resume_base64 && !data.resume_url) {
      return NextResponse.json(
        { error: "Resume file is required. Please attach your resume PDF and try again." },
        { status: 400 }
      );
    }

    const client = await pool.connect();
    try {
      await client.query(`
        ALTER TABLE applicants
        ADD COLUMN IF NOT EXISTS resume_data TEXT,
        ADD COLUMN IF NOT EXISTS resume_type TEXT,
        ADD COLUMN IF NOT EXISTS portfolio_data TEXT,
        ADD COLUMN IF NOT EXISTS portfolio_type TEXT,
        ADD COLUMN IF NOT EXISTS portfolio_name TEXT;
      `);
      await client.query("BEGIN");

      // 1. Get and increment sequence counter
      const seqRes = await client.query(`
        UPDATE app_settings
        SET value = jsonb_set(
          value,
          '{seq}',
          to_jsonb(COALESCE((value->>'seq')::int, 0) + 1)
        ),
        updated_at = CURRENT_TIMESTAMP
        WHERE key = 'applicant_seq'
        RETURNING (value->>'seq')::int as new_seq;
      `);

      let seq = 1;
      if (seqRes.rows.length > 0 && seqRes.rows[0].new_seq) {
        seq = seqRes.rows[0].new_seq;
      }

      const now = new Date();
      const yy = String(now.getFullYear()).slice(-2);
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const ref = `TBM-${yy}${mm}-${String(seq).padStart(4, "0")}`;
      const id = data.id || "a" + Date.now();

      const num = (x: any) => (x === "" || x == null ? 0 : Number(x));

      const defaultScore = {
        Craft: Math.min(4, Math.max(1, Math.round(num(data.rel) || 2))),
        Thinking: 3,
        Culture: 3,
        Speed: 3,
      };

      const initialNotes = [
        {
          text: `Application received online for ${data.dept || data.role}.`,
          by: "Website",
          at: now.toISOString(),
        },
      ];

      // Fetch role details for clean department & title mapping (essential for Google Sheets sync)
      let dept = data.dept;
      let roleTitle = data.role_title;
      const roleInfo = await client.query(
        "SELECT title, dept FROM roles WHERE id = $1 LIMIT 1;",
        [data.role]
      );
      if (roleInfo.rows.length > 0) {
        if (!dept) dept = roleInfo.rows[0].dept;
        if (!roleTitle) roleTitle = roleInfo.rows[0].title;
      }
      if (!dept) dept = "Creative Team";
      if (!roleTitle) roleTitle = data.role;

      const hrDashOrigin = (process.env.HR_DASHBOARD_URL || "").replace(/\/+$/, "");
      const resumeApiUrl = hrDashOrigin
        ? `${hrDashOrigin}/api/resume/${id}`
        : withBasePath(`/api/resume/${id}`);

      const fallbackResumeUrl = data.resume_base64 ? resumeApiUrl : null;
      const initialResumeUrl = data.resume_url || fallbackResumeUrl;

      const fallbackPortfolioUrl = data.portfolio_base64
        ? `${resumeApiUrl}?kind=portfolio`
        : null;
      const initialPortfolio = data.portfolio || fallbackPortfolioUrl;

      // 2. Insert applicant with full organized columns + full file & custom backup
      const insertRes = await client.query(
        `
        INSERT INTO applicants (
          id, ref, name, email, phone, age, gender, city, mumbai,
          role, role_title, dept, stage, applied_at, total, rel, ctc, ectc,
          notice, buyout, joining, negotiable, lastco, lastdes,
          langs, resume_url, resume_name, resume_data, resume_type,
          portfolio, portfolio_name, portfolio_data, portfolio_type,
          linkedin, instagram,
          why, admire, problem, source, referral, consent,
          custom, score, notes
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9,
          $10, $11, $12, 'New', CURRENT_TIMESTAMP, $13, $14, $15, $16,
          $17, $18, $19, $20, $21, $22,
          $23, $24, $25, $26, $27,
          $28, $29, $30, $31,
          $32, $33,
          $34, $35, $36, $37, $38, $39,
          $40, $41, $42
        )
        RETURNING id, ref, name, role_title, dept, stage, applied_at;
      `,
        [
          id,
          ref,
          data.name,
          data.email,
          data.phone,
          data.age ? Number(data.age) : null,
          data.gender || null,
          data.city,
          data.mumbai || "Yes",
          data.role,
          roleTitle,
          dept,
          num(data.total),
          num(data.rel),
          num(data.ctc),
          num(data.ectc),
          data.notice || "30 days",
          data.buyout || "No",
          data.joining || null,
          data.negotiable || null,
          data.lastco || null,
          data.lastdes || null,
          Array.isArray(data.langs) ? data.langs : [],
          initialResumeUrl,
          data.resume_name || null,
          data.resume_base64 || null,
          data.resume_type || null,
          initialPortfolio,
          data.portfolio_name || null,
          data.portfolio_base64 || null,
          data.portfolio_type || null,
          data.linkedin || null,
          data.instagram || null,
          data.why || null,
          data.admire || null,
          data.problem || null,
          data.source || "Website",
          data.referral || null,
          data.consent !== false,
          JSON.stringify(data.custom && typeof data.custom === "object" ? data.custom : {}),
          JSON.stringify(defaultScore),
          JSON.stringify(initialNotes),
        ]
      );

      await client.query("COMMIT");

      const customSummary =
        data.custom && typeof data.custom === "object" && Object.keys(data.custom).length > 0
          ? " | " +
            Object.entries(data.custom)
              .map(([k, v]) => `${k}: ${v}`)
              .join(" | ")
          : "";

      // Real-time sync to Master Google Sheet + Google Drive PDF/image upload
      try {
        await syncApplicantToGoogleSheets({
          ref,
          applied_at: now.toISOString(),
          name: data.name,
          email: data.email,
          phone: data.phone,
          city: data.city,
          mumbai: data.mumbai || "Yes",
          dept,
          role_title: roleTitle,
          stage: "New",
          notice: data.notice || "30 days",
          joining: data.joining || null,
          buyout: data.buyout || "No",
          total_exp: num(data.total),
          rel_exp: num(data.rel),
          ctc: num(data.ctc),
          ectc: num(data.ectc),
          negotiable: data.negotiable || null,
          lastco: data.lastco || null,
          lastdes: data.lastdes || null,
          langs: Array.isArray(data.langs) ? data.langs.join(", ") : String(data.langs || ""),
          resume_name: data.resume_name || null,
          resume_url: data.resume_url || null,
          resume_base64: data.resume_base64 || null,
          resume_type: data.resume_type || "application/pdf",
          portfolio: initialPortfolio,
          portfolio_name: data.portfolio_name || null,
          portfolio_base64: data.portfolio_base64 || null,
          portfolio_type: data.portfolio_type || "application/pdf",
          linkedin: data.linkedin || null,
          instagram: data.instagram || null,
          why: data.why || null,
          admire: data.admire || null,
          problem: data.problem || null,
          brand_improvement:
            data.custom?.cmxdap9al ||
            data.custom?.["If you had the opportunity to improve something about this brand, what changes or suggestions would you bring in, and how do you think they would make a difference?"] ||
            null,
          source: data.source || "Website",
          referral: data.referral || null,
          craft: defaultScore.Craft,
          thinking: defaultScore.Thinking,
          culture: defaultScore.Culture,
          speed: defaultScore.Speed,
          notes: `Application received online for ${dept}.${customSummary}`,
        });
      } catch (syncErr) {
        console.error("Sheets sync error:", syncErr);
      }

      return NextResponse.json({
        success: true,
        applicant: insertRes.rows[0],
      });
    } catch (err: any) {
      await client.query("ROLLBACK");
      console.error("Failed to insert applicant:", err);
      return NextResponse.json(
        { error: "Database error saving application", details: err.message },
        { status: 500 }
      );
    } finally {
      client.release();
    }
  } catch (err: any) {
    console.error("Apply API error:", err);
    return NextResponse.json(
      { error: "Internal server error", details: err.message },
      { status: 500 }
    );
  }
}
