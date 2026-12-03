"use client";

import React, { useMemo, useState } from "react";
import { Applicant, Role, DashboardRolePermission, ApplicationStage } from "@/types";
import { STAGES, DEPTS } from "@/data/data";
import { fitOf } from "@/lib/dashboard";

interface PipelineViewProps {
  applicants: Applicant[];
  roles: Role[];
  departments?: string[];
  permission: DashboardRolePermission;
  onSelectApplicant: (applicant: Applicant) => void;
  onUpdateStage: (applicant: Applicant, newStage: ApplicationStage) => void;
}

export const PipelineView: React.FC<PipelineViewProps> = ({
  applicants,
  roles,
  departments = [...DEPTS],
  permission,
  onSelectApplicant,
  onUpdateStage,
}) => {
  const [draggedAppId, setDraggedAppId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);
  const [liveMsg, setLiveMsg] = useState<string>("");
  const [deptFilter, setDeptFilter] = useState<string>("All");

  const scopedApps = permission.scope
    ? applicants.filter((a) => {
        const r = roles.find((x) => x.id === a.role);
        return r?.dept === permission.scope || a.dept === permission.scope;
      })
    : applicants;

  const deptOf = (a: Applicant) =>
    roles.find((x) => x.id === a.role)?.dept || a.dept || "Other";

  const deptCounts = useMemo(() => {
    const counts: Record<string, number> = { All: scopedApps.length };
    for (const d of departments) counts[d] = 0;
    for (const a of scopedApps) {
      const d = deptOf(a);
      counts[d] = (counts[d] || 0) + 1;
    }
    return counts;
  }, [scopedApps, roles, departments]);

  const deptOptions = useMemo(() => {
    const set = new Set<string>(departments);
    for (const a of scopedApps) set.add(deptOf(a));
    return Array.from(set);
  }, [scopedApps, roles, departments]);

  const visibleApps = useMemo(() => {
    if (deptFilter === "All") return scopedApps;
    return scopedApps.filter((a) => deptOf(a) === deptFilter);
  }, [scopedApps, deptFilter, roles]);

  const now = Date.now();
  const dayMs = 86400000;

  const handleDragStart = (e: React.DragEvent, appId: string) => {
    setDraggedAppId(appId);
    e.dataTransfer.setData("text/plain", appId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragEnd = () => {
    setDraggedAppId(null);
    setDragOverCol(null);
  };

  const handleDragOver = (e: React.DragEvent, stage: string) => {
    e.preventDefault();
    if (dragOverCol !== stage) {
      setDragOverCol(stage);
    }
  };

  const handleDragLeave = () => {
    setDragOverCol(null);
  };

  const handleDrop = (e: React.DragEvent, targetStage: ApplicationStage) => {
    e.preventDefault();
    setDragOverCol(null);
    const appId = draggedAppId || e.dataTransfer.getData("text/plain");
    setDraggedAppId(null);
    if (!appId) return;

    const applicant = scopedApps.find((a) => a.id === appId);
    if (applicant && applicant.stage !== targetStage) {
      onUpdateStage(applicant, targetStage);
      setLiveMsg(`${applicant.name} moved to ${targetStage}.`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent, applicant: Applicant) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelectApplicant(applicant);
      return;
    }

    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const currentIndex = STAGES.indexOf(applicant.stage);
      const delta = e.key === "ArrowRight" ? 1 : -1;
      const nextIndex = Math.min(
        STAGES.length - 1,
        Math.max(0, currentIndex + delta)
      );
      const nextStage = STAGES[nextIndex];

      if (nextStage !== applicant.stage) {
        onUpdateStage(applicant, nextStage);
        setLiveMsg(`${applicant.name} moved to ${nextStage}.`);
      }
    }
  };

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: "16px",
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1>Pipeline</h1>
          <p className="dsub">
            Drag a card to move it. With a keyboard, focus a card and use ← →. Enter
            opens the profile.
          </p>
        </div>

        <div className="field" style={{ minWidth: "230px", marginBottom: "8px" }}>
          <label htmlFor="pipe-dept">Department</label>
          <select
            id="pipe-dept"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
          >
            <option value="All">All departments ({deptCounts.All})</option>
            {deptOptions.map((d) => (
              <option key={d} value={d}>
                {d} ({deptCounts[d] || 0})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Board */}
      <div className="board">
        {STAGES.map((s) => {
          const colApps = visibleApps.filter((a) => a.stage === s);
          const isOver = dragOverCol === s;

          return (
            <section
              key={s}
              className={`col ${isOver ? "over" : ""}`}
              data-col={s}
              aria-label={s}
              onDragOver={(e) => handleDragOver(e, s)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, s)}
            >
              <h3>
                <span className="stage" data-s={s}>
                  {s}
                </span>
                <span className="muted">{colApps.length}</span>
              </h3>

              {colApps.map((a) => {
                const r = roles.find((x) => x.id === a.role);
                const roleTitle = r?.title || a.roleTitle || a.role;
                const fitScore = fitOf(a, roles).score;

                const appliedTime = new Date(
                  a.applied || a.appliedAt || ""
                ).getTime();
                const daysInSystem = !isNaN(appliedTime)
                  ? Math.max(0, Math.round((now - appliedTime) / dayMs))
                  : a.daysAgo ?? 0;

                const isBeingDragged = draggedAppId === a.id;

                return (
                  <article
                    key={a.id}
                    className={`card ${isBeingDragged ? "drag" : ""}`}
                    draggable
                    tabIndex={0}
                    data-card={a.id}
                    aria-label={`${a.name}, ${roleTitle}, ${s}`}
                    onDragStart={(e) => handleDragStart(e, a.id)}
                    onDragEnd={handleDragEnd}
                    onClick={() => onSelectApplicant(a)}
                    onKeyDown={(e) => handleKeyDown(e, a)}
                  >
                    <b>{a.name}</b>
                    <span>{roleTitle}</span>
                    <div className="crow">
                      <span>Fit {fitScore}</span>
                      <span>{daysInSystem}d in system</span>
                    </div>
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>

      {/* Screen Reader Live Region */}
      <p className="sr" id="pipelive" aria-live="polite">
        {liveMsg}
      </p>
    </div>
  );
};

export default PipelineView;
