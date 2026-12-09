"use client";

import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { ROLES, DEPTS } from "@/data/data";
import { Role } from "@/types";
import { withBasePath } from "@/lib/appConfig";
import { DepartmentFilter } from "@/components/roles/DepartmentFilter";
import { JobCard } from "@/components/roles/JobCard";
import dynamic from "next/dynamic";
import { Toast } from "@/components/ui/Toast";

const RoleDetailDrawer = dynamic(
  () => import("@/components/roles/RoleDetailDrawer").then((mod) => mod.RoleDetailDrawer),
  { ssr: false }
);

const ApplicationModal = dynamic(
  () => import("@/components/apply/ApplicationModal").then((mod) => mod.ApplicationModal),
  { ssr: false }
);

interface OpenRolesProps {
  onApplyRole?: (role: Role) => void;
}

export const OpenRoles: React.FC<OpenRolesProps> = ({ onApplyRole }) => {
  const [allRoles, setAllRoles] = useState<Role[]>(ROLES);
  const [departments, setDepartments] = useState<string[]>([...DEPTS]);
  const [selectedDept, setSelectedDept] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [applyRoleId, setApplyRoleId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string>("");
  const [toastVisible, setToastVisible] = useState<boolean>(false);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastVisible(false);
    }, 2400);
  }, []);

  // Sync roles from live DB API, localStorage, and dashboard updates
  useEffect(() => {
    let active = true;
    try {
      const raw = localStorage.getItem("tbm-dash-roles");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setAllRoles(parsed);
        }
      }
    } catch {
      // ignore invalid storage
    }

    fetch(withBasePath("/api/roles"), { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.success && Array.isArray(data.roles)) {
          setAllRoles(data.roles);
          try {
            localStorage.setItem("tbm-dash-roles", JSON.stringify(data.roles));
          } catch {
            // ignore storage quota
          }
        }
      })
      .catch(() => {});

    const onRolesUpdated = (e: Event) => {
      const detail = (e as CustomEvent<Role[]>).detail;
      if (Array.isArray(detail)) setAllRoles(detail);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === "tbm-dash-roles" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setAllRoles(parsed);
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener("tbm-roles-updated", onRolesUpdated);
    window.addEventListener("storage", onStorage);

    try {
      const rawDepts = localStorage.getItem("tbm-dash-depts");
      if (rawDepts) {
        const parsed = JSON.parse(rawDepts);
        if (Array.isArray(parsed) && parsed.length > 0) setDepartments(parsed);
      }
    } catch {
      // ignore
    }

    fetch(withBasePath("/api/departments"), { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.success && Array.isArray(data.departments)) {
          setDepartments(data.departments);
          try {
            localStorage.setItem("tbm-dash-depts", JSON.stringify(data.departments));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {});

    const onDeptsUpdated = (e: Event) => {
      const detail = (e as CustomEvent<string[]>).detail;
      if (Array.isArray(detail)) setDepartments(detail);
    };
    const refreshLive = () => {
      fetch(withBasePath("/api/roles"), { cache: "no-store" })
        .then((res) => res.json())
        .then((data) => {
          if (active && data?.success && Array.isArray(data.roles)) {
            setAllRoles(data.roles);
            try {
              localStorage.setItem("tbm-dash-roles", JSON.stringify(data.roles));
            } catch {
              // ignore storage quota
            }
          }
        })
        .catch(() => {});

      fetch(withBasePath("/api/departments"), { cache: "no-store" })
        .then((res) => res.json())
        .then((data) => {
          if (active && data?.success && Array.isArray(data.departments)) {
            setDepartments(data.departments);
            try {
              localStorage.setItem("tbm-dash-depts", JSON.stringify(data.departments));
            } catch {
              // ignore
            }
          }
        })
        .catch(() => {});
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshLive();
      }
    };

    window.addEventListener("tbm-depts-updated", onDeptsUpdated);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      active = false;
      window.removeEventListener("tbm-roles-updated", onRolesUpdated);
      window.removeEventListener("tbm-depts-updated", onDeptsUpdated);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  // Active open roles
  const openRoles = useMemo(() => {
    return allRoles.filter((r) => r.status === "Open");
  }, [allRoles]);

  // Deep-linking from Indeed or external job boards (e.g. ?role=creative-strategist or ?apply=copywriter)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const params = new URLSearchParams(window.location.search);
      const roleParam = params.get("role") || params.get("apply") || params.get("job");
      if (roleParam) {
        const targetRole = openRoles.find(
          (r) =>
            r.id.toLowerCase() === roleParam.toLowerCase() ||
            r.title.toLowerCase().replace(/[^a-z0-9]/g, "") ===
              roleParam.toLowerCase().replace(/[^a-z0-9]/g, "")
        );
        if (targetRole) {
          if (params.get("apply") || window.location.hash === "#apply") {
            setApplyRoleId(targetRole.id);
            setIsModalOpen(true);
          } else {
            setSelectedRole(targetRole);
            setIsDrawerOpen(true);
          }
        }
      }
    } catch (e) {
      console.warn("Error parsing role deep link:", e);
    }
  }, [openRoles]);

  // Department counts for badges
  const roleCounts = useMemo(() => {
    const counts: Record<string, number> = {
      All: openRoles.length,
    };
    departments.forEach((dept) => {
      counts[dept] = openRoles.filter((r) => r.dept === dept).length;
    });
    return counts;
  }, [openRoles, departments]);

  // Filtered roles based on department and search query
  const filteredRoles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return openRoles.filter((r) => {
      const matchesDept = selectedDept === "All" || r.dept === selectedDept;
      const matchesQuery =
        !q ||
        [
          r.title,
          r.dept,
          r.problem,
          ...r.resp,
          ...r.must,
          ...(r.nice || []),
          ...(r.langs || []),
        ]
          .join(" ")
          .toLowerCase()
          .includes(q);
      return matchesDept && matchesQuery;
    });
  }, [openRoles, selectedDept, searchQuery]);

  const handleOpenRole = useCallback((role: Role) => {
    setSelectedRole(role);
    setIsDrawerOpen(true);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setIsDrawerOpen(false);
  }, []);

  const handleApply = useCallback(
    (role: Role) => {
      setIsDrawerOpen(false);
      setApplyRoleId(role.id);
      setIsModalOpen(true);
      if (onApplyRole) {
        onApplyRole(role);
      }
    },
    [onApplyRole]
  );

  const countText = `${filteredRoles.length} open role${
    filteredRoles.length === 1 ? "" : "s"
  }${selectedDept !== "All" ? " in " + selectedDept : ""}. All based in Lower Parel, Mumbai.`;

  return (
    <section className="band" id="roles" aria-labelledby="roles-h">
      <div className="wrap">
        <div className="roles-head">
          <div>
            <p className="kicker">Join our tribe</p>
            <h2 id="roles-h" className="sec-h">
              Be a part of TBM Tribe
            </h2>
          </div>
          <label className="search">
            <span className="sr">Search roles</span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              id="roleq"
              placeholder="Search roles, skills, languages"
              autoComplete="off"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>
        </div>

        {/* Filter Chips */}
        <DepartmentFilter
          departments={departments}
          selectedDept={selectedDept}
          onSelectDept={setSelectedDept}
          roleCounts={roleCounts}
        />

        {/* Dynamic Count Text */}
        <p
          className="small muted"
          id="rolecount"
          aria-live="polite"
          style={{ marginTop: "20px" }}
        >
          {countText}
        </p>

        {/* Role List */}
        <div className="rolelist" id="rolelist">
          {filteredRoles.length > 0 ? (
            filteredRoles.map((role) => (
              <JobCard
                key={role.id}
                role={role}
                onSelectRole={handleOpenRole}
              />
            ))
          ) : (
            <p className="empty">
              Nothing here right now. Write to careers@theboredmonkey.com with a
              problem you&apos;d solve, and we&apos;ll keep you in mind.
            </p>
          )}
        </div>
      </div>

      {/* Role Detail Drawer & Backdrop */}
      <RoleDetailDrawer
        role={selectedRole}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        onApply={handleApply}
      />

      {/* Application Modal */}
      <ApplicationModal
        isOpen={isModalOpen}
        roleId={applyRoleId}
        roles={allRoles}
        onClose={() => setIsModalOpen(false)}
        onToast={showToast}
      />

      {/* Toast Status */}
      <Toast message={toastMsg} isOpen={toastVisible} />
    </section>
  );
};

export default OpenRoles;
