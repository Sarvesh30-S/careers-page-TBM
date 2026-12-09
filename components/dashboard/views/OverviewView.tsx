"use client";

import React, { useEffect, useRef, useState } from "react";
import { Applicant, Role, DashboardRolePermission } from "@/types";
import { STAGES } from "@/data/data";
import { median, reachedIdx } from "@/lib/dashboard";

function useCountUp(target: number, duration = 1100): number {
  const [val, setVal] = useState(0);
  const prevRef = useRef(0);

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVal(target);
      prevRef.current = target;
      return;
    }

    const startVal = prevRef.current;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + (target - startVal) * eased);
      setVal(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);

  return val;
}

const AnimatedCount: React.FC<{ value: number; duration?: number; suffix?: string }> = ({
  value,
  duration = 1100,
  suffix = "",
}) => {
  const animated = useCountUp(value, duration);
  return (
    <>
      {animated}
      {suffix}
    </>
  );
};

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
  const [barsReady, setBarsReady] = useState(false);

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setBarsReady(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, []);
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
        <h1>
          Inside the <span className="ov-hl">tribe</span>.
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
          <b>
            <AnimatedCount value={openRolesCount} duration={950} />
          </b>
          <span className="ov-kpi-sub">Active on careers page</span>
        </div>

        <div className="ov-kpi">
          <div className="ov-kpi-top">
            <span className="ov-kpi-lbl">Total applicants</span>
            {newLastWeek > 0 && (
              <span className="ov-pill accent">+{newLastWeek} this week</span>
            )}
          </div>
          <b>
            <AnimatedCount value={scopedApps.length} duration={1150} />
          </b>
          <span className="ov-kpi-sub">{newLastWeek} received in last 7 days</span>
        </div>

        <div className="ov-kpi">
          <div className="ov-kpi-top">
            <span className="ov-kpi-lbl">Median time-to-hire</span>
            <span className="ov-pill">Target 22d</span>
          </div>
          <b>
            {tth != null ? <AnimatedCount value={tth} duration={1050} suffix="d" /> : "—"}
          </b>
          <span className="ov-kpi-sub">From application to hire</span>
        </div>

        <div className="ov-kpi">
          <div className="ov-kpi-top">
            <span className="ov-kpi-lbl">In interview</span>
            <span className="ov-pill">Active</span>
          </div>
          <b>
            <AnimatedCount value={inInterviewCount} duration={950} />
          </b>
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
            <span className="ov-pill">
              <AnimatedCount value={scopedApps.length} duration={1150} suffix=" total" />
            </span>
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
                      style={{
                        width: barsReady ? `${widthPct}%` : "0%",
                        transitionDelay: `${i * 180}ms`,
                      }}
                    />
                  </span>
                  <em>
                    <AnimatedCount value={n} duration={2200} />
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
                        style={{
                          width: barsReady ? `${widthPct}%` : "0%",
                          transitionDelay: `${idx * 180}ms`,
                        }}
                      />
                    </span>
                    <em>
                      <AnimatedCount value={n} duration={2200} />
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
