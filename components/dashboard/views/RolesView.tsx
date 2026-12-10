"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Role, Applicant } from "@/types";
import { DEPTS } from "@/data/data";

const RoleStatusSwitch: React.FC<{
  title: string;
  status: Role["status"];
  onChange: (next: Role["status"]) => void;
}> = ({ title, status, onChange }) => {
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });
  const [squish, setSquish] = useState(false);
  const prevRef = useRef(status);

  useEffect(() => {
    const update = () => {
      const btn = btnRefs.current[status];
      if (!btn) return;
      setPill({ left: btn.offsetLeft, width: btn.offsetWidth, ready: true });
    };
    update();

    if (prevRef.current !== status) {
      prevRef.current = status;
      setSquish(true);
      const t = setTimeout(() => setSquish(false), 320);
      window.addEventListener("resize", update);
      return () => {
        clearTimeout(t);
        window.removeEventListener("resize", update);
      };
    }

    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [status]);

  return (
    <div className="rstat-seg" role="group" aria-label={`Status for ${title}`}>
      {pill.ready && (
        <span
          className={`rstat-pill ${squish ? "squish" : ""}`}
          data-st={status}
          aria-hidden="true"
          style={{
            width: `${pill.width}px`,
            transform: `translate3d(${pill.left}px, 0, 0)`,
          }}
        />
      )}
      {(["Open", "On Hold", "Closed"] as Role["status"][]).map((st) => (
        <button
          key={st}
          ref={(el) => {
            btnRefs.current[st] = el;
          }}
          type="button"
          className={`rstat-opt ${status === st ? "active" : ""}`}
          data-st={st}
          aria-pressed={status === st}
          onClick={() => {
            if (status !== st) onChange(st);
          }}
        >
          {st === "On Hold" ? "Hold" : st}
        </button>
      ))}
    </div>
  );
};

interface RolesViewProps {
  roles: Role[];
  applicants: Applicant[];
  departments?: string[];
  onSaveRole: (role: Role) => void;
  onToast: (msg: string) => void;
}

export const RolesView: React.FC<RolesViewProps> = ({
  roles,
  applicants,
  departments = [...DEPTS],
  onSaveRole,
  onToast,
}) => {
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [viewingRole, setViewingRole] = useState<Role | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [aiBullets, setAiBullets] = useState<string>("");
  const [roleError, setRoleError] = useState<string>("");

  const [formData, setFormData] = useState({
    id: "",
    title: "",
    dept: DEPTS[0],
    type: "Full-time",
    location: "Lower Parel, Mumbai",
    pay: "",
    exp0: "1",
    exp1: "3",
    problem: "",
    resp: "",
    must: "",
    nice: "",
    metrics: "",
    status: "Open" as Role["status"],
  });

  const handleOpenNewRole = () => {
    setEditingRole(null);
    setFormData({
      id: "",
      title: "",
      dept: DEPTS[0],
      type: "Full-time",
      location: "Lower Parel, Mumbai",
      pay: "",
      exp0: "1",
      exp1: "3",
      problem: "",
      resp: "",
      must: "",
      nice: "",
      metrics: "",
      status: "Open",
    });
    setAiBullets("");
    setRoleError("");
    setIsDrawerOpen(true);
  };

  const handleEditRole = (r: Role) => {
    setEditingRole(r);
    setFormData({
      id: r.id,
      title: r.title,
      dept: (r.dept as any) || DEPTS[0],
      type: r.type,
      location: r.location || "Lower Parel, Mumbai",
      pay: r.pay,
      exp0: String(r.exp[0]),
      exp1: String(r.exp[1]),
      problem: r.problem,
      resp: (r.resp || []).join("\n"),
      must: (r.must || []).join("\n"),
      nice: (r.nice || []).join("\n"),
      metrics: r.metrics || "",
      status: r.status,
    });
    setAiBullets("");
    setRoleError("");
    setIsDrawerOpen(true);
  };

  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});
  const prevTopsRef = useRef<Record<string, number>>({});
  const movedIdRef = useRef<string | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);

  const handleChangeStatus = (r: Role, newStatus: Role["status"]) => {
    const tops: Record<string, number> = {};
    Object.entries(rowRefs.current).forEach(([id, el]) => {
      if (el) tops[id] = el.getBoundingClientRect().top;
    });
    prevTopsRef.current = tops;
    movedIdRef.current = r.id;
    setMovingId(r.id);

    const updated: Role = {
      ...r,
      status: newStatus,
    };
    onSaveRole(updated);
    onToast(
      `${r.title} is now ${updated.status.toLowerCase()}. Updated on site.`
    );
  };

  const STATUS_ORDER: Record<Role["status"], number> = {
    Open: 0,
    "On Hold": 1,
    Closed: 2,
  };

  const sortedRoles = [...roles].sort(
    (a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9)
  );

  const orderKey = sortedRoles.map((r) => `${r.id}:${r.status}`).join("|");

  useLayoutEffect(() => {
    const prevTops = prevTopsRef.current;
    if (Object.keys(prevTops).length === 0) return;

    const animatedEls: HTMLTableRowElement[] = [];
    sortedRoles.forEach((r) => {
      const el = rowRefs.current[r.id];
      const oldTop = prevTops[r.id];
      if (!el || oldTop === undefined) return;
      const newTop = el.getBoundingClientRect().top;
      const deltaY = oldTop - newTop;
      if (Math.abs(deltaY) < 1) return;

      el.style.transition = "none";
      el.style.transform = `translate3d(0, ${deltaY}px, 0)`;
      animatedEls.push(el);
    });

    prevTopsRef.current = {};

    if (animatedEls.length === 0) {
      setMovingId(null);
      return;
    }

    // Force layout flush before playing FLIP transition
    animatedEls[0].getBoundingClientRect();

    let raf = requestAnimationFrame(() => {
      animatedEls.forEach((el) => {
        el.style.transition = "transform 0.82s cubic-bezier(0.22, 1, 0.36, 1)";
        el.style.transform = "translate3d(0, 0, 0)";
      });
    });

    const cleanupTimer = setTimeout(() => {
      animatedEls.forEach((el) => {
        el.style.transition = "";
        el.style.transform = "";
      });
      movedIdRef.current = null;
      setMovingId(null);
    }, 860);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(cleanupTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderKey]);

  const handleAiDraft = () => {
    if (!aiBullets.trim()) return;
    const bullets = aiBullets.split("\n").filter((b) => b.trim());
    setFormData((prev) => ({
      ...prev,
      problem: `Own and scale: ${bullets[0]?.replace(/^[-*]\s*/, "") || "key business outcome"}.`,
      resp: bullets.map((b) => b.replace(/^[-*]\s*/, "")).join("\n"),
      must: bullets.slice(0, 3).map((b) => b.replace(/^[-*]\s*/, "")).join("\n"),
      metrics: "Retention, efficiency, and on-time delivery.",
    }));
    onToast("Drafted description from your bullets.");
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setRoleError("Give the role a title.");
      return;
    }

    const lo = Number(formData.exp0) || 0;
    const hi = Math.max(lo, Number(formData.exp1) || lo);
    const lines = (text: string) =>
      text.split("\n").map((s) => s.trim()).filter(Boolean);
    const mustLines = lines(formData.must);

    const keys = [
      ...new Set(
        mustLines.join(" ").toLowerCase().match(/[a-z]{5,}/g) || []
      ),
    ].slice(0, 10);

    const roleId =
      formData.id ||
      formData.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") +
        "-" +
        Date.now().toString(36).slice(-4);

    const roleToSave: Role = {
      id: roleId,
      title: formData.title.trim(),
      dept: formData.dept,
      type: formData.type,
      location: formData.location,
      pay: formData.pay,
      exp: [lo, hi],
      problem: formData.problem.trim(),
      resp: lines(formData.resp),
      must: mustLines,
      nice: lines(formData.nice),
      metrics: formData.metrics.trim(),
      status: formData.status,
      keys,
      langs: [],
    };

    onSaveRole(roleToSave);
    setIsDrawerOpen(false);
    onToast("Role saved. It's live on the careers site.");
  };

  const openCount = roles.filter((r) => r.status === "Open").length;
  const closedCount = roles.filter((r) => r.status !== "Open").length;

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "16px",
          flexWrap: "wrap",
          alignItems: "flex-end",
        }}
      >
        <div>
          <h1>Roles</h1>
          <p className="dsub">
            {openCount} open, {closedCount} closed. Changes show on the careers
            site instantly.
          </p>
        </div>
        <button
          className="btn primary"
          type="button"
          data-newrole
          onClick={handleOpenNewRole}
        >
          New role
        </button>
      </div>

      <div className="scroll">
        <table className="stack">
          <thead>
            <tr>
              <th>Role</th>
              <th>Department</th>
              <th>Type</th>
              <th className="num" style={{ paddingRight: 28 }}>Applicants</th>
              <th>Status</th>
              <th style={{ textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sortedRoles.map((r) => {
              const roleApps = applicants.filter((a) => a.role === r.id);
              return (
                <tr
                  key={r.id}
                  ref={(el) => {
                    rowRefs.current[r.id] = el;
                  }}
                  className={movingId === r.id ? "role-row-moving" : ""}
                  tabIndex={0}
                  data-editrole={r.id}
                >
                  <td className="nm">
                    <b>{r.title}</b>
                    <span>
                      {r.exp[0]}–{r.exp[1]} yrs · {r.pay}
                    </span>
                  </td>
                  <td>{r.dept}</td>
                  <td>{r.type}</td>
                  <td className="num" style={{ paddingRight: 28 }}>{roleApps.length}</td>
                  <td>
                    <span className="stage" data-s={r.status}>
                      {r.status}
                    </span>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <div className="role-acts">
                      <button
                        className="ract-btn"
                        type="button"
                        onClick={() => setViewingRole(r)}
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                        View
                      </button>
                      <button
                        className="ract-btn"
                        type="button"
                        onClick={() => handleEditRole(r)}
                      >
                        <svg width="12.5" height="12.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                        </svg>
                        Edit
                      </button>
                      <RoleStatusSwitch
                        title={r.title}
                        status={r.status}
                        onChange={(st) => handleChangeStatus(r, st)}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Role Editor Drawer */}
      <div
        className={`scrim ${isDrawerOpen ? "on" : ""}`}
        onClick={() => setIsDrawerOpen(false)}
      />
      <aside
        className={`drawer panel ${isDrawerOpen ? "on" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Role editor"
      >
        {isDrawerOpen && (
          <>
            <div className="dh">
              <b>{editingRole ? "Edit role" : "New role"}</b>
              <button
                className="x"
                type="button"
                aria-label="Close editor"
                onClick={() => setIsDrawerOpen(false)}
              >
                ×
              </button>
            </div>

            <form
              className="db"
              id="roleform"
              onSubmit={handleSave}
              style={{ display: "grid", gap: "18px" }}
            >
              {/* AI Draft Assist */}
              <section className="ai" style={{ margin: 0 }}>
                <div className="aih">
                  <b>Draft with AI</b>
                  <span className="tag">Suggestion · edit before saving</span>
                </div>
                <textarea
                  id="re-bullets"
                  placeholder="Paste a few bullets, e.g.&#10;- run creator shoots for 3 brands&#10;- 2+ years in production&#10;- fluent in Telugu"
                  value={aiBullets}
                  onChange={(e) => setAiBullets(e.target.value)}
                  aria-label="Bullets for AI draft"
                />
                <button
                  type="button"
                  className="btn ghost sm"
                  style={{ marginTop: "10px" }}
                  onClick={handleAiDraft}
                >
                  Draft the description
                </button>
              </section>

              <div className="field">
                <label htmlFor="re-title">Role title</label>
                <input
                  id="re-title"
                  type="text"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  required
                />
              </div>

              <div className="two">
                <div className="field">
                  <label htmlFor="re-dept">Department</label>
                  <select
                    id="re-dept"
                    value={formData.dept}
                    onChange={(e) =>
                      setFormData({ ...formData, dept: e.target.value as any })
                    }
                  >
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="re-type">Type</label>
                  <select
                    id="re-type"
                    value={formData.type}
                    onChange={(e) =>
                      setFormData({ ...formData, type: e.target.value })
                    }
                  >
                    <option value="Full-time">Full-time</option>
                    <option value="Internship">Internship</option>
                    <option value="Contract">Contract</option>
                  </select>
                </div>
              </div>

              <div className="two">
                <div className="field">
                  <label htmlFor="re-location">Location</label>
                  <input
                    id="re-location"
                    type="text"
                    value={formData.location}
                    onChange={(e) =>
                      setFormData({ ...formData, location: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="re-pay">Pay range (monthly)</label>
                  <input
                    id="re-pay"
                    type="text"
                    placeholder="e.g. ₹50k–75k / month"
                    value={formData.pay}
                    onChange={(e) =>
                      setFormData({ ...formData, pay: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="two">
                <div className="field">
                  <label htmlFor="re-exp0">Min experience (yrs)</label>
                  <input
                    id="re-exp0"
                    type="number"
                    value={formData.exp0}
                    onChange={(e) =>
                      setFormData({ ...formData, exp0: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="re-exp1">Max experience (yrs)</label>
                  <input
                    id="re-exp1"
                    type="number"
                    value={formData.exp1}
                    onChange={(e) =>
                      setFormData({ ...formData, exp1: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="re-problem">The problem this person owns</label>
                <textarea
                  id="re-problem"
                  value={formData.problem}
                  onChange={(e) =>
                    setFormData({ ...formData, problem: e.target.value })
                  }
                />
                <p className="hint">One line. Candidates read this first.</p>
              </div>

              <div className="field">
                <label htmlFor="re-resp">Responsibilities</label>
                <textarea
                  id="re-resp"
                  value={formData.resp}
                  onChange={(e) =>
                    setFormData({ ...formData, resp: e.target.value })
                  }
                />
                <p className="hint">One per line.</p>
              </div>

              <div className="field">
                <label htmlFor="re-must">Must-have skills</label>
                <textarea
                  id="re-must"
                  value={formData.must}
                  onChange={(e) =>
                    setFormData({ ...formData, must: e.target.value })
                  }
                />
                <p className="hint">
                  One per line. The AI fit score reads these.
                </p>
              </div>

              <div className="field">
                <label htmlFor="re-nice">Good to have</label>
                <textarea
                  id="re-nice"
                  value={formData.nice}
                  onChange={(e) =>
                    setFormData({ ...formData, nice: e.target.value })
                  }
                />
                <p className="hint">One per line.</p>
              </div>

              <div className="field">
                <label htmlFor="re-metrics">How they&apos;ll know it&apos;s working</label>
                <textarea
                  id="re-metrics"
                  value={formData.metrics}
                  onChange={(e) =>
                    setFormData({ ...formData, metrics: e.target.value })
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="re-status">Status</label>
                <select
                  id="re-status"
                  value={formData.status}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      status: e.target.value as Role["status"],
                    })
                  }
                >
                  <option value="Open">Open</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
            </form>

            <div className="df">
              <span className="small muted" id="roleerr" aria-live="polite">
                {roleError}
              </span>
              <button
                className="btn primary"
                type="button"
                onClick={handleSave}
              >
                Save role
              </button>
            </div>
          </>
        )}
      </aside>

      {/* Role Details View Drawer */}
      <div
        className={`scrim ${viewingRole ? "on" : ""}`}
        onClick={() => setViewingRole(null)}
      />
      <aside
        className={`drawer panel ${viewingRole ? "on" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Role details"
      >
        {viewingRole && (
          <>
            <div className="dh">
              <div>
                <b>{viewingRole.title}</b>
                <div className="small muted" style={{ marginTop: 2 }}>
                  {viewingRole.dept} · {viewingRole.type} · {viewingRole.location || "Lower Parel, Mumbai"}
                </div>
              </div>
              <button
                className="x"
                type="button"
                aria-label="Close"
                onClick={() => setViewingRole(null)}
              >
                ✕
              </button>
            </div>

            <div className="db" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
                <span className="stage" data-s={viewingRole.status}>
                  {viewingRole.status}
                </span>
                <span className="small muted">
                  {viewingRole.exp[0]}–{viewingRole.exp[1]} yrs experience
                </span>
                {viewingRole.pay && (
                  <span className="small muted">· {viewingRole.pay}</span>
                )}
                <span className="small muted">
                  · {applicants.filter((a) => a.role === viewingRole.id).length} applicants
                </span>
              </div>

              {viewingRole.problem && (
                <div>
                  <div className="small muted" style={{ fontWeight: 600, marginBottom: 6 }}>
                    The problem
                  </div>
                  <p style={{ margin: 0, lineHeight: 1.55 }}>{viewingRole.problem}</p>
                </div>
              )}

              {viewingRole.resp && viewingRole.resp.length > 0 && (
                <div>
                  <div className="small muted" style={{ fontWeight: 600, marginBottom: 6 }}>
                    Responsibilities
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
                    {viewingRole.resp.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {viewingRole.must && viewingRole.must.length > 0 && (
                <div>
                  <div className="small muted" style={{ fontWeight: 600, marginBottom: 6 }}>
                    Must-haves
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
                    {viewingRole.must.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {viewingRole.nice && viewingRole.nice.length > 0 && (
                <div>
                  <div className="small muted" style={{ fontWeight: 600, marginBottom: 6 }}>
                    Nice-to-haves
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
                    {viewingRole.nice.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {viewingRole.metrics && (
                <div>
                  <div className="small muted" style={{ fontWeight: 600, marginBottom: 6 }}>
                    Success metrics
                  </div>
                  <p style={{ margin: 0, lineHeight: 1.55 }}>{viewingRole.metrics}</p>
                </div>
              )}
            </div>

            <div className="df" style={{ justifyContent: "space-between" }}>
              <button
                className="btn"
                type="button"
                onClick={() => setViewingRole(null)}
              >
                Close
              </button>
              <button
                className="btn primary"
                type="button"
                onClick={() => {
                  const target = viewingRole;
                  setViewingRole(null);
                  handleEditRole(target);
                }}
              >
                Edit role
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
};

export default RolesView;
