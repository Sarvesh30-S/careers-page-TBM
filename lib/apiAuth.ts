import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { APP_MODE } from "@/lib/appConfig";

export interface AdminAuthResult {
  ok: boolean;
  email?: string;
  response?: NextResponse;
}

export function isPublicOnlyMode(): boolean {
  return APP_MODE === "public";
}

export function isAuthorizedEmail(email: string): boolean {
  const normalized = email.toLowerCase().trim();
  const allowedDomain = (process.env.AUTHORIZED_DOMAINS || "theboredmonkey.com")
    .toLowerCase()
    .trim();
  const rawAllowedEmails = (process.env.AUTHORIZED_ADMIN_EMAILS || "")
    .toLowerCase()
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);

  return (
    (Boolean(allowedDomain) && normalized.endsWith(`@${allowedDomain}`)) ||
    rawAllowedEmails.includes(normalized)
  );
}

/**
 * Guard admin-only API routes:
 * 1. Block completely when deployed in public-only mode.
 * 2. Require a valid team_sessions cookie belonging to an authorized HR/Founder email.
 */
export async function requireDashboardAdmin(
  req: NextRequest
): Promise<AdminAuthResult> {
  if (isPublicOnlyMode()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Endpoint disabled on public careers site" },
        { status: 403 }
      ),
    };
  }

  const sessionId = req.cookies.get("tbm_team_session")?.value;
  if (!sessionId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const rows = await query(
    `
    SELECT s.email
    FROM team_sessions s
    JOIN team_users u ON s.user_id = u.id
    WHERE s.id = $1 AND s.expires_at > NOW();
    `,
    [sessionId]
  );

  if (rows.length === 0 || !isAuthorizedEmail(rows[0].email)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  return { ok: true, email: rows[0].email };
}
