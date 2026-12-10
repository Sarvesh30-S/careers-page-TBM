"use client";

import React, { useState, useEffect } from "react";
import { Applicant, Role, FormField, ApplicationStage } from "@/types";
import { STAGES } from "@/data/data";
import { fitOf, summaryOf, emailOf, formatMonthly } from "@/lib/dashboard";

interface ApplicantDrawerProps {
  applicant: Applicant | null;
  roles: Role[];
  fields?: FormField[];
  hidePay?: boolean;
  onClose: () => void;
  onUpdateStage: (applicant: Applicant, stage: ApplicationStage) => void;
  onUpdateScore: (applicant: Applicant, score: Record<string, number>) => void;
  onAddNote: (applicant: Applicant, noteText: string) => void;
  onToast: (msg: string) => void;
}

const SC = [
  "Logic",
  "First principles",
  "Second-order thinking",
  "Mental models",
  "Creative",
  "Judgment",
  "People & ownership",
];

export const ApplicantDrawer: React.FC<ApplicantDrawerProps> = ({
  applicant,
  roles,
  fields = [],
  hidePay,
  onClose,
  onUpdateStage,
  onUpdateScore,
  onAddNote,
  onToast,
}) => {
  const [newNoteText, setNewNoteText] = useState<string>("");
  const [emailDraft, setEmailDraft] = useState<string>("");
  const [aiSummary, setAiSummary] = useState<string>("");
  const [aiRationale, setAiRationale] = useState<string>("");

  useEffect(() => {
    if (applicant) {
      setNewNoteText("");
      setEmailDraft("");
      setAiSummary(applicant.ai?.summary || summaryOf(applicant, hidePay));
      const fit = fitOf(applicant, roles);
      setAiRationale(applicant.ai?.rationale || fit.why.join("\n"));
    }
  }, [applicant, hidePay, roles]);

  if (!applicant) return null;

  const r = roles.find((x) => x.id === applicant.role);
  const roleTitle = r?.title || applicant.roleTitle || applicant.role;
  const deptTitle = r?.dept || applicant.dept || "General";
  const fitResult = fitOf(applicant, roles);
  const scores = applicant.score || {};

  const handleScoreClick = (comp: string, val: number) => {
    const updated = { ...scores, [comp]: val };
    onUpdateScore(applicant, updated);
  };

  const handleAddNoteClick = () => {
    if (!newNoteText.trim()) return;
    onAddNote(applicant, newNoteText.trim());
    setNewNoteText("");
  };

  const handleStageSelect = (newStage: ApplicationStage) => {
    if (newStage !== applicant.stage) {
      onUpdateStage(applicant, newStage);
    }
  };

  const handleGenerateEmail = (kind: "invite" | "reject") => {
    const text = emailOf(applicant, kind, roles);
    setEmailDraft(text);
  };

  const fmtD = (iso?: string): string => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
  };

  const fmtT = (iso?: string): string => {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    });
  };

  const detailRows: [string, string][] = [
    ["Email", applicant.email],
    ["Phone", applicant.phone],
    ["City", applicant.city],
    ["Open to Mumbai", applicant.mumbai || "Yes"],
    ["Experience", `${applicant.total} yrs (${applicant.rel} relevant)`],
    [
      "Last role",
      [applicant.lastdes, applicant.lastco].filter(Boolean).join(", ") || "—",
    ],
    [
      "Notice",
      `${applicant.notice || "30 days"}${
        applicant.buyout === "Yes" ? ", buyout possible" : ""
      }`,
    ],
    ...(hidePay
      ? []
      : [
          [
            "Pay",
            applicant.ctc
              ? `${formatMonthly(applicant.ctc)} now → ${formatMonthly(
                  applicant.ectc
                )} expected${
                  applicant.negotiable === "Yes" ? ", negotiable" : ""
                }`
              : `${formatMonthly(applicant.ectc)} expected`,
          ] as [string, string],
        ]),
    ["Languages", (applicant.langs || []).join(", ") || "—"],
    [
      "Source",
      (applicant.source || "Website") +
        (applicant.referral ? `, via ${applicant.referral}` : ""),
    ],
    ["Applied", fmtD(applicant.applied || applicant.appliedAt)],
  ];

  return (
    <>
      <div className="scrim on" onClick={onClose} />
      <aside
        className="drawer panel on"
        role="dialog"
        aria-modal="true"
        aria-label="Applicant profile"
        data-lenis-prevent
      >
        <div className="dh">
          <div>
            <b>{applicant.name}</b>
            <div className="small muted">
              {roleTitle} · {deptTitle}
            </div>
          </div>
          <button
            className="x"
            type="button"
            data-close="drawer"
            aria-label="Close profile"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="db" data-lenis-prevent>
          {/* Details Grid */}
          <dl className="pgrid">
            {detailRows
              .filter((x) => x[1])
              .map(([k, val]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{val}</dd>
                </div>
              ))}
          </dl>

          {/* Resume Section */}
          <div style={{ marginTop: "20px", marginBottom: "20px" }}>
            <h4 style={{ margin: "0 0 10px 0", fontSize: "14px", fontWeight: 600, color: "var(--ink)" }}>
              Resume / CV Document
            </h4>
            <div
              style={{
                padding: "16px",
                borderRadius: "12px",
                background: "var(--soft)",
                border: "1px solid var(--line)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "14px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, flex: "1 1 240px" }}>
                <div
                  style={{
                    width: "42px",
                    height: "42px",
                    borderRadius: "10px",
                    background: "rgba(220, 38, 38, 0.12)",
                    color: "#DC2626",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                    <line x1="10" y1="9" x2="8" y2="9" />
                  </svg>
                </div>
                <div style={{ minWidth: 0 }}>
                  <span
                    style={{
                      display: "block",
                      fontWeight: 600,
                      fontSize: "14px",
                      color: "var(--ink)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={applicant.resumeName || applicant.resume || "Resume"}
                  >
                    {applicant.resumeName || applicant.resume || "No resume uploaded"}
                  </span>
                  <span style={{ fontSize: "12px", color: "var(--muted)", display: "block", marginTop: "2px" }}>
                    {applicant.resumeUrl
                      ? "PDF Document · Stored in Google Drive"
                      : applicant.resumeName || applicant.resume
                      ? "File name recorded · PDF pending in Drive"
                      : "Candidate did not attach a resume"}
                  </span>
                </div>
              </div>

              {applicant.resumeUrl ? (
                <a
                  href={applicant.resumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn primary sm"
                  style={{
                    minHeight: "36px",
                    fontSize: "13px",
                    padding: "0 16px",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    textDecoration: "none",
                  }}
                >
                  <span>Open PDF</span>
                  <span aria-hidden="true">↗</span>
                </a>
              ) : (
                <span
                  style={{
                    fontSize: "11px",
                    padding: "4px 8px",
                    borderRadius: "6px",
                    background: "var(--line)",
                    color: "var(--muted)",
                    fontWeight: 500,
                  }}
                >
                  Past Test Record
                </span>
              )}
            </div>
          </div>

          {/* Online Profiles & Portfolio */}
          <h4>Online profiles and portfolio</h4>
          <p style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginBottom: "20px" }}>
            {applicant.portfolio && (
              <a
                href={
                  /^https?:/i.test(applicant.portfolio)
                    ? applicant.portfolio
                    : `https://${applicant.portfolio}`
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                Portfolio ↗
              </a>
            )}
            {applicant.linkedin && (
              <a
                href={
                  /^https?:/i.test(applicant.linkedin)
                    ? applicant.linkedin
                    : `https://${applicant.linkedin}`
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                LinkedIn ↗
              </a>
            )}
            {applicant.instagram && (
              <a
                href={
                  /^https?:/i.test(applicant.instagram)
                    ? applicant.instagram
                    : `https://instagram.com/${applicant.instagram.replace(
                        "@",
                        ""
                      )}`
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                Instagram ↗
              </a>
            )}
            {!applicant.portfolio &&
              !applicant.linkedin &&
              !applicant.instagram && (
                <span className="muted">No links shared.</span>
              )}
          </p>

          {/* Answers */}
          <h4>Their answers</h4>
          <ul className="lines">
            <li>
              <span className="small muted">
                {fields.find((f) => f.id === "why")?.label || "Why TBM"}
              </span>
              <br />
              {applicant.why || "—"}
            </li>
            <li>
              <span className="small muted">
                {fields.find((f) => f.id === "admire")?.label ||
                  "Campaign or creator they admire"}
              </span>
              <br />
              {applicant.admire || "—"}
            </li>
            <li>
              <span className="small muted">
                {fields.find((f) => f.id === "problem")?.label ||
                  "Brand problem they'd solve"}
              </span>
              <br />
              {applicant.problem || "—"}
            </li>
            {applicant.custom &&
              Object.entries(applicant.custom)
                .filter(
                  ([key, val]) =>
                    val != null &&
                    String(val).trim() !== "" &&
                    !["why", "admire", "problem", "name", "email", "phone", "age", "gender", "city", "mumbai", "dept", "role", "joining", "notice", "ctc", "ectc", "negotiable", "total", "rel", "lastco", "lastdes", "langs", "resume", "portfolio", "linkedin", "instagram", "source", "referral", "consent"].includes(key)
                )
                .map(([key, val]) => {
                  const fieldLabel =
                    fields.find((f) => f.id === key)?.label || key;
                  return (
                    <li key={key}>
                      <span className="small muted">{fieldLabel}</span>
                      <br />
                      {Array.isArray(val) ? val.join(", ") : String(val)}
                    </li>
                  );
                })}
          </ul>

          {/* AI Assist Section */}
          <section className="ai" aria-label="AI assist">
            <div className="aih">
              <b>Summary</b>
              <span className="tag">AI suggestion · edit before use</span>
            </div>
            <textarea
              aria-label="AI summary, editable"
              value={aiSummary}
              onChange={(e) => setAiSummary(e.target.value)}
            />

            <div className="aih" style={{ marginTop: "18px" }}>
              <b>Fit against must-haves</b>
              <span className="fitbig">
                {fitResult.score}
                <small>/ 100</small>
              </span>
            </div>
            <textarea
              aria-label="Fit rationale, editable"
              value={aiRationale}
              onChange={(e) => setAiRationale(e.target.value)}
            />
            <p className="note" style={{ marginTop: "8px" }}>
              Scores are a reading aid, not a decision. A person moves every
              stage.
            </p>

            <div
              style={{
                display: "flex",
                gap: "8px",
                flexWrap: "wrap",
                marginTop: "14px",
              }}
            >
              <button
                type="button"
                className="btn ghost sm"
                data-email="invite"
                onClick={() => handleGenerateEmail("invite")}
              >
                Draft interview email
              </button>
              <button
                type="button"
                className="btn ghost sm"
                data-email="reject"
                onClick={() => handleGenerateEmail("reject")}
              >
                Draft rejection email
              </button>
            </div>

            {emailDraft && (
              <div id="emailbox" style={{ marginTop: "14px" }}>
                <textarea
                  readOnly
                  style={{
                    minHeight: "160px",
                    width: "100%",
                    fontFamily: "var(--sans)",
                  }}
                  value={emailDraft}
                />
                <button
                  type="button"
                  className="btn ghost sm"
                  style={{ marginTop: "8px" }}
                  onClick={() => {
                    navigator.clipboard?.writeText(emailDraft);
                    onToast("Email draft copied.");
                  }}
                >
                  Copy email text
                </button>
              </div>
            )}
          </section>

          {/* Scorecard */}
          <h4>Scorecard</h4>
          <div className="score">
            {SC.map((k) => (
              <React.Fragment key={k}>
                <span>{k}</span>
                <div
                  className="seg"
                  role="group"
                  aria-label={`${k} rating`}
                >
                  {[1, 2, 3, 4].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className="chip"
                      data-score={k}
                      data-val={n}
                      aria-pressed={scores[k] === n}
                      onClick={() => handleScoreClick(k, n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </React.Fragment>
            ))}
          </div>

          {/* Recruiter Notes */}
          <h4>Notes</h4>
          <ul className="notes">
            {(applicant.notes || []).length > 0 ? (
              applicant.notes?.map((n, i) => (
                <li key={i}>
                  {n.text}
                  <span>
                    {n.by} · {fmtD(n.at)} {fmtT(n.at)}
                  </span>
                </li>
              ))
            ) : (
              <li className="muted">No notes yet.</li>
            )}
          </ul>

          <textarea
            id="newnote"
            placeholder="What did you notice? Be specific."
            aria-label="New note"
            style={{ minHeight: "80px", width: "100%" }}
            value={newNoteText}
            onChange={(e) => setNewNoteText(e.target.value)}
          />
          <button
            type="button"
            className="btn ghost sm"
            data-note
            style={{ marginTop: "8px" }}
            onClick={handleAddNoteClick}
          >
            Add note
          </button>
        </div>

        {/* Drawer Footer: Stage Dropdown */}
        <div className="df">
          <label
            className="small"
            style={{ display: "flex", gap: "10px", alignItems: "center" }}
          >
            Stage{" "}
            <select
              id="stagesel"
              style={{ width: "auto", minHeight: "40px" }}
              value={applicant.stage}
              onChange={(e) =>
                handleStageSelect(e.target.value as ApplicationStage)
              }
            >
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <span className="small muted">Changes save instantly.</span>
        </div>
      </aside>
    </>
  );
};

export default ApplicantDrawer;
