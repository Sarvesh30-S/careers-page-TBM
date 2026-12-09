"use client";

import React from "react";
import { Applicant, Role, DashboardRolePermission } from "@/types";
import { STAGES } from "@/data/data";
import { median, reachedIdx } from "@/lib/dashboard";

interface OverviewViewProps {
  applicants: Applicant[];
  roles: Role[];
  permission: DashboardRolePermission;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  applicants,
  roles,
  permission,
}) => {
  const scopedApps = permission.scope
    ? applicants.filter((a) => {
        const r = roles.find((x) => x.id === a.role);
        return r?.dept === permission.scope || a.dept === permission.scope;
      })
    : applicants;

  const scopedRoles = permission.scope
    ? roles.filter((r) => r.dept === permission.scope)
    : roles;

  const openRolesCount = scopedRoles.filter((r) => r.status === "Open").length;

  const now = Date.now();
  const dayMs = 86400000;
  const newLastWeek = scopedApps.filter((a) => {
    const t = new Date(a.applied || a.appliedAt || "").getTime();
    return !isNaN(t) && now - t < 7 * dayMs;
  }).length;

  const hiredApps = scopedApps.filter((a) => a.hiredAt || a.hiredAfter);
  const tthValues = hiredApps.map((a) => {
    if (a.hiredAfter != null) return a.hiredAfter;
    if (a.hiredAt) {
      const start = new Date(a.applied || a.appliedAt || "").getTime();
      const end = new Date(a.hiredAt).getTime();
      if (!isNaN(start) && !isNaN(end)) return Math.round((end - start) / dayMs);
    }
    return 22;
  });
  const tth = median(tthValues);

  const inInterviewCount = scopedApps.filter((a) => a.stage === "Interview").length;

  // Funnel by stage
  const funnelStages = STAGES.slice(0, 5); // New, Shortlisted, Interview, Offer, Hired
  const fun: [string, number][] = funnelStages.map((s, i) => [
    s,
    scopedApps.filter((a) => reachedIdx(a) >= i).length,
  ]);

  let drop = -1;
  let worst = 0;
  for (let i = 1; i < fun.length; i++) {
    const prev = fun[i - 1][1];
    const cur = fun[i][1];
    const p = prev ? 1 - cur / prev : 0;
    if (p > worst) {
      worst = p;
      drop = i;
    }
  }

  // Dept counts
  const deptMap: Record<string, number> = {};
  scopedApps.forEach((a) => {
    const r = roles.find((x) => x.id === a.role);
    const d = r?.dept || a.dept || "General";
    deptMap[d] = (deptMap[d] || 0) + 1;
  });
  const depts = Object.entries(deptMap).sort((a, b) => b[1] - a[1]);

  const maxFun = fun[0]?.[1] || 0;
  const maxDept = depts[0]?.[1] || 0;
  const topDept = depts[0]?.[0];
  const hasDrop = drop > 0 && scopedApps.length > 0;
  const dropFrom = hasDrop ? fun[drop - 1][0] : "";
  const dropTo = hasDrop ? fun[drop][0] : "";
  const dropPct =
    hasDrop && fun[drop - 1][1] > 0
      ? Math.round(((fun[drop - 1][1] - fun[drop][1]) / fun[drop - 1][1]) * 100)
      : 0;

  return (
    <div>
      <div className="ov-hero">
        <span className="ov-kicker">
          <i className="ov-pulse" aria-hidden="true" />
          Inside the tribe
        </span>
        <h1>
          {hasDrop ? (
            <>
              Most candidates drop between{" "}
              <span className="ov-hl">{dropFrom}</span> and{" "}
              <span className="ov-hl">{dropTo}</span>.
            </>
          ) : (
            <>
              Hiring at a <span className="ov-hl">glance</span>.
            </>
          )}
        </h1>
        <p className="dsub ov-sub">
          {permission.scope ? `${permission.scope} · ` : ""}
          {scopedApps.length} applicants in the system
          {hasDrop && dropPct > 0 ? ` · ${dropPct}% drop-off at ${dropTo}` : ""}
          {topDept ? ` · Highest interest in ${topDept}` : ""}
        </p>
      </div>

      {/* 4 KPI Cards */}
      <div className="ov-kpis">
        <div className="ov-kpi">
          <div className="ov-kpi-top">
            <span className="ov-kpi-lbl">Open roles</span>
            <span className="ov-pill good">Live</span>
          </div>
          <b>{openRolesCount}</b>
          <span className="ov-kpi-sub">Active on careers page</span>
        </div>

        <div className="ov-kpi">
          <div className="ov-kpi-top">
            <span className="ov-kpi-lbl">Total applicants</span>
            {newLastWeek > 0 && (
              <span className="ov-pill accent">+{newLastWeek} this week</span>
            )}
          </div>
          <b>{scopedApps.length}</b>
          <span className="ov-kpi-sub">{newLastWeek} received in last 7 days</span>
        </div>

        <div className="ov-kpi">
          <div className="ov-kpi-top">
            <span className="ov-kpi-lbl">Median time-to-hire</span>
            <span className="ov-pill">Target 22d</span>
          </div>
          <b>{tth != null ? `${tth}d` : "—"}</b>
          <span className="ov-kpi-sub">From application to hire</span>
        </div>

        <div className="ov-kpi">
          <div className="ov-kpi-top">
            <span className="ov-kpi-lbl">In interview</span>
            <span className="ov-pill">Active</span>
          </div>
          <b>{inInterviewCount}</b>
          <span className="ov-kpi-sub">Candidates in interview stage</span>
        </div>
      </div>

      {/* 2 Comparison Cards */}
      <div className="cols ov-cols">
        {/* Funnel */}
        <div className="blk ov-card">
          <div className="ov-card-head">
            <div>
              <h2>Funnel by stage</h2>
              <p className="so">People who reached each stage.</p>
            </div>
            <span className="ov-pill">{scopedApps.length} total</span>
          </div>
          <div className="bars ov-bars">
            {fun.map(([label, n], i) => {
              const widthPct = maxFun && n > 0 ? Math.max(4, (n / maxFun) * 100) : 0;
              const sharePct = scopedApps.length > 0 ? Math.round((n / scopedApps.length) * 100) : 0;
              const isDrop = i === drop && scopedApps.length > 0;
              return (
                <div key={label} className={`bar ov-bar ${isDrop ? "is-drop" : ""}`}>
                  <span className="ov-bar-lbl">
                    {label}
                    {isDrop && <small className="ov-drop-tag">Drop-off</small>}
                  </span>
                  <span className="track">
                    <i
                      className={isDrop ? "hi" : ""}
                      style={{ width: `${widthPct}%` }}
                    />
                  </span>
                  <em>
                    {n}
                    <small>{sharePct}%</small>
                  </em>
                </div>
              );
            })}
          </div>
        </div>

        {/* Departments */}
        <div className="blk ov-card">
          <div className="ov-card-head">
            <div>
              <h2>Applicants by department</h2>
              <p className="so">Where interest is, and isn&apos;t.</p>
            </div>
            <span className="ov-pill">{depts.length} teams</span>
          </div>
          <div className="bars ov-bars">
            {depts.length > 0 ? (
              depts.map(([label, n], idx) => {
                const widthPct = maxDept && n > 0 ? Math.max(4, (n / maxDept) * 100) : 0;
                const sharePct = scopedApps.length > 0 ? Math.round((n / scopedApps.length) * 100) : 0;
                return (
                  <div key={label} className="bar ov-bar">
                    <span className="ov-bar-lbl">{label}</span>
                    <span className="track">
                      <i
                        className={idx === 0 ? "top" : ""}
                        style={{ width: `${widthPct}%` }}
                      />
                    </span>
                    <em>
                      {n}
                      <small>{sharePct}%</small>
                    </em>
                  </div>
                );
              })
            ) : (
              <p className="note">No applications received yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default OverviewView;
