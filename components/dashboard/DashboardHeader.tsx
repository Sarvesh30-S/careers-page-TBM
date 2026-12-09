"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { TABNAMES } from "@/data/data";
import { Applicant, DashboardRolePermission, Role } from "@/types";
import { withBasePath } from "@/lib/appConfig";

interface DashboardHeaderProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  permission: DashboardRolePermission;
  user?: { email: string; name?: string; picture?: string };
  applicants?: Applicant[];
  roles?: Role[];
  unseenIds?: string[];
  onOpenApplicant?: (applicant: Applicant) => void;
  onMarkAllSeen?: () => void;
  onViewSite: () => void;
  onLogout: () => void;
}

function formatTimeAgo(dateStr?: string): string {
  if (!dateStr) return "Recently";
  const ts = new Date(dateStr).getTime();
  if (isNaN(ts)) return "Recently";
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  currentTab,
  onTabChange,
  permission,
  user,
  applicants = [],
  roles = [],
  unseenIds = [],
  onOpenApplicant,
  onMarkAllSeen,
  onViewSite,
  onLogout,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notifOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onEsc);
    };
  }, [notifOpen]);

  const unseenSet = new Set(unseenIds);
  const recentApplicants = [...applicants]
    .sort((a, b) => {
      const ta = new Date(a.applied || a.appliedAt || 0).getTime();
      const tb = new Date(b.applied || b.appliedAt || 0).getTime();
      return tb - ta;
    })
    .slice(0, 5);
  const tabsRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });
  const [squish, setSquish] = useState(false);
  const prevTabRef = useRef(currentTab);

  useEffect(() => {
    const updatePill = () => {
      const btn = btnRefs.current[currentTab];
      if (!btn) return;
      setPill({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
        ready: true,
      });
    };

    updatePill();

    if (prevTabRef.current !== currentTab) {
      prevTabRef.current = currentTab;
      setSquish(true);
      const btn = btnRefs.current[currentTab];
      btn?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      const t = setTimeout(() => setSquish(false), 320);
      window.addEventListener("resize", updatePill);
      return () => {
        clearTimeout(t);
        window.removeEventListener("resize", updatePill);
      };
    }

    window.addEventListener("resize", updatePill);
    return () => window.removeEventListener("resize", updatePill);
  }, [currentTab, permission.tabs]);

  return (
    <header className="dtop">
      <div className="wrap">
        <a
          href="#top"
          aria-label="Careers site"
          onClick={(e) => {
            e.preventDefault();
            onViewSite();
          }}
        >
          <Image
            className="logo logo-light"
            src={withBasePath("/assets/logo-light.png")}
            alt="TheBoredMonkey"
            width={137}
            height={24}
            priority
          />
          <Image
            className="logo logo-dark"
            src={withBasePath("/assets/logo-dark.png")}
            alt="TheBoredMonkey"
            width={137}
            height={24}
            priority
          />
        </a>

        <div ref={tabsRef} className="tabs" role="tablist" aria-label="Dashboard sections">
          {pill.ready && (
            <span
              className={`tab-pill ${squish ? "squish" : ""}`}
              aria-hidden="true"
              style={{
                width: `${pill.width}px`,
                transform: `translate3d(${pill.left}px, 0, 0)`,
              }}
            />
          )}
          {permission.tabs.map((t) => (
            <button
              key={t}
              ref={(el) => {
                btnRefs.current[t] = el;
              }}
              role="tab"
              data-tab={t}
              aria-selected={t === currentTab}
              onClick={() => onTabChange(t)}
            >
              {TABNAMES[t] || t}
            </button>
          ))}
        </div>

        <div className="who">
          <div className="notif-wrap" ref={notifRef}>
            <button
              type="button"
              className={`notif-btn ${unseenIds.length > 0 ? "has-new" : ""}`}
              aria-label={`Notifications (${unseenIds.length} new candidates)`}
              aria-expanded={notifOpen}
              onClick={() => setNotifOpen((prev) => !prev)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {unseenIds.length > 0 && (
                <span className="notif-badge">{unseenIds.length}</span>
              )}
            </button>

            {notifOpen && (
              <div className="notif-pop" role="dialog" aria-label="Candidate notifications">
                <div className="notif-head">
                  <b>
                    Candidate alerts
                    {unseenIds.length > 0 && (
                      <span className="notif-pill">{unseenIds.length} new</span>
                    )}
                  </b>
                  {unseenIds.length > 0 && onMarkAllSeen && (
                    <button
                      type="button"
                      className="link small"
                      onClick={() => onMarkAllSeen()}
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                {recentApplicants.length === 0 ? (
                  <p className="small muted" style={{ padding: "14px 16px", margin: 0 }}>
                    No applications yet.
                  </p>
                ) : (
                  <div className="notif-list">
                    {recentApplicants.map((a) => {
                      const isNew = unseenSet.has(a.id);
                      const roleTitle =
                        roles.find((r) => r.id === a.role)?.title || a.roleTitle || a.role;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          className={`notif-item ${isNew ? "unread" : ""}`}
                          onClick={() => {
                            setNotifOpen(false);
                            onOpenApplicant?.(a);
                          }}
                        >
                          <span className={`notif-dot ${isNew ? "on" : ""}`} aria-hidden="true" />
                          <span className="notif-body">
                            <strong>{a.name}</strong>
                            <span>
                              {roleTitle} · {formatTimeAgo(a.applied || a.appliedAt)}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <span className="hide-m who-user">
            {user?.picture ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.picture}
                alt={user.name || user.email}
                className="who-avatar"
              />
            ) : (
              <span className="who-avatar who-fallback" aria-hidden="true">
                {(user?.name || user?.email || "T")[0].toUpperCase()}
              </span>
            )}
            <span>{user?.name || user?.email || permission.label}</span>
          </span>
          <button
            className="btn ghost sm"
            type="button"
            onClick={onViewSite}
          >
            View site
          </button>
          <button
            className="btn ghost sm"
            type="button"
            data-logout
            onClick={onLogout}
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
};

export default DashboardHeader;
