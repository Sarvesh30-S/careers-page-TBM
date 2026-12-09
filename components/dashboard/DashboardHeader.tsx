"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { TABNAMES } from "@/data/data";
import { DashboardRolePermission } from "@/types";
import { withBasePath } from "@/lib/appConfig";

interface DashboardHeaderProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  permission: DashboardRolePermission;
  user?: { email: string; name?: string; picture?: string };
  unseenCount?: number;
  onMarkAllSeen?: () => void;
  onViewSite: () => void;
  onLogout: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  currentTab,
  onTabChange,
  permission,
  user,
  unseenCount = 0,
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
              className={`notif-bell ${unseenCount > 0 ? "has-new" : ""}`}
              aria-label={
                unseenCount > 0
                  ? `${unseenCount} new ${unseenCount === 1 ? "candidate" : "candidates"}`
                  : "Notifications"
              }
              aria-expanded={notifOpen}
              onClick={() => setNotifOpen((prev) => !prev)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {unseenCount > 0 && (
                <span className="notif-count">{unseenCount}</span>
              )}
            </button>

            {notifOpen && (
              <div className="notif-alert-box" role="status">
                <p>
                  {unseenCount > 0 ? (
                    <>
                      <strong>{unseenCount}</strong> new{" "}
                      {unseenCount === 1 ? "candidate" : "candidates"} registered.
                    </>
                  ) : (
                    "No new candidates registered."
                  )}
                </p>
                {unseenCount > 0 && (
                  <button
                    type="button"
                    className="btn primary sm"
                    style={{ width: "100%", marginTop: "10px", minHeight: "34px" }}
                    onClick={() => {
                      setNotifOpen(false);
                      onMarkAllSeen?.();
                      onTabChange("applicants");
                    }}
                  >
                    View applicants
                  </button>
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
