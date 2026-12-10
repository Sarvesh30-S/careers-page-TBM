"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Applicant,
  Role,
  FormField,
  DashboardSession,
  ApplicationStage,
} from "@/types";
import { ROLES as DEFAULT_ROLES, FIELDS as DEFAULT_FIELDS, DEPTS as DEFAULT_DEPTS, PERMS } from "@/data/data";
import { APP_MODE, PUBLIC_CAREERS_URL, withBasePath } from "@/lib/appConfig";
import { Toast } from "@/components/ui/Toast";
import DashboardLogin from "./DashboardLogin";
import DashboardHeader from "./DashboardHeader";
import OverviewView from "./views/OverviewView";
import ApplicantsView from "./views/ApplicantsView";
import PipelineView from "./views/PipelineView";
import RolesView from "./views/RolesView";
import DepartmentsView from "./views/DepartmentsView";
import FormBuilderView from "./views/FormBuilderView";
import ExportsView from "./views/ExportsView";
import ApplicantDrawer from "./ApplicantDrawer";

const SESSION_KEY = "tbm-dash-session";
const ROLES_KEY = "tbm-dash-roles";
const FIELDS_KEY = "tbm-dash-fields";
const DEPTS_KEY = "tbm-dash-depts";
const SEEN_APPS_KEY = "tbm-seen-applicant-ids";

export const DashboardContainer: React.FC = () => {
  const isStandaloneDash = APP_MODE === "dashboard";
  const [isDash, setIsDash] = useState<boolean>(isStandaloneDash);
  const [session, setSession] = useState<DashboardSession | null>(null);
  const [tab, setTab] = useState<string>("overview");
  const skipFirstTabSave = useRef(true);
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [roles, setRoles] = useState<Role[]>(DEFAULT_ROLES);
  const [fields, setFields] = useState<FormField[]>(DEFAULT_FIELDS);
  const [departments, setDepartments] = useState<string[]>([...DEFAULT_DEPTS]);
  const [selectedApp, setSelectedApp] = useState<Applicant | null>(null);
  const [seenIds, setSeenIds] = useState<string[] | null>(null);
  const seenIdsRef = useRef<string[] | null>(null);
  const toastedIdsRef = useRef<Set<string>>(new Set());

  // Toast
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

  // Sync hash and body.dash class
  useEffect(() => {
    if (isStandaloneDash) {
      setIsDash(true);
      document.body.classList.add("dash");
      document.documentElement.classList.add("is-dash");
      return;
    }

    const checkHash = () => {
      const active = window.location.hash === "#dashboard";
      setIsDash(active);
      document.body.classList.toggle("dash", active);
      document.documentElement.classList.toggle("is-dash", active);
      if (active) {
        window.scrollTo(0, 0);
      }
    };

    checkHash();
    window.addEventListener("hashchange", checkHash);
    return () => window.removeEventListener("hashchange", checkHash);
  }, [isStandaloneDash]);

  // Restore session, roles, and fields from localStorage and server
  useEffect(() => {
    try {
      const rawSession = localStorage.getItem(SESSION_KEY);
      if (rawSession) setSession(JSON.parse(rawSession));

      const rawRoles = localStorage.getItem(ROLES_KEY);
      if (rawRoles) setRoles(JSON.parse(rawRoles));

      const rawFields = localStorage.getItem(FIELDS_KEY);
      if (rawFields) setFields(JSON.parse(rawFields));

      const rawApps = sessionStorage.getItem("tbm-dash-applicants");
      if (rawApps) {
        const parsedApps = JSON.parse(rawApps);
        if (Array.isArray(parsedApps)) setApplicants(parsedApps);
      }

      const savedTab = sessionStorage.getItem("tbm-dash-tab");
      if (savedTab) setTab(savedTab);
    } catch (e) {
      console.warn("Storage restore error:", e);
    }

    // Verify server session
    const verifyServerSession = async () => {
      try {
        const res = await fetch(withBasePath("/api/auth/session"));
        const data = await res.json();
        if (data.authenticated && data.user) {
          setSession(data.user);
          localStorage.setItem(SESSION_KEY, JSON.stringify(data.user));
        } else if (data.authenticated === false) {
          // Server session expired/invalid
          setSession(null);
          localStorage.removeItem(SESSION_KEY);
        }
      } catch (err) {
        console.warn("Server session check error:", err);
      }
    };
    verifyServerSession();
  }, []);

  // Fetch live applicants & roles from PostgreSQL database
  const fetchApplicants = useCallback(async () => {
    try {
      const res = await fetch(withBasePath("/api/applicants"), { cache: "no-store" });
      const data = await res.json();
      if (data.success && Array.isArray(data.applicants)) {
        const list: Applicant[] = data.applicants;
        setApplicants(list);

        // Track unseen new candidate registrations
        let known = seenIdsRef.current;
        if (known === null) {
          try {
            const rawSeen = localStorage.getItem(SEEN_APPS_KEY);
            if (rawSeen) {
              const parsed = JSON.parse(rawSeen);
              if (Array.isArray(parsed)) known = parsed;
            }
          } catch {
            // ignore
          }
          if (known === null) {
            known = list.map((a) => a.id);
            try {
              localStorage.setItem(SEEN_APPS_KEY, JSON.stringify(known));
            } catch {
              // ignore
            }
          }
          seenIdsRef.current = known;
          list.forEach((a) => toastedIdsRef.current.add(a.id));
          setSeenIds(known);
        } else {
          const newOnes = list.filter(
            (a) => !known!.includes(a.id) && !toastedIdsRef.current.has(a.id)
          );
          if (newOnes.length > 0) {
            newOnes.forEach((a) => toastedIdsRef.current.add(a.id));
            const first = newOnes[0];
            showToast(
              newOnes.length === 1
                ? `New candidate: ${first.name} just applied!`
                : `${newOnes.length} new candidates just applied!`
            );
          }
        }

        try {
          sessionStorage.setItem("tbm-dash-applicants", JSON.stringify(list));
        } catch {
          // ignore
        }
      }
    } catch (err) {
      console.warn("Error fetching applicants from API:", err);
    }
  }, [showToast]);

  const fetchRoles = useCallback(async () => {
    try {
      const res = await fetch(withBasePath("/api/roles"), { cache: "no-store" });
      const data = await res.json();
      if (data.success && Array.isArray(data.roles)) {
        setRoles(data.roles);
        localStorage.setItem(ROLES_KEY, JSON.stringify(data.roles));
        window.dispatchEvent(new CustomEvent("tbm-roles-updated", { detail: data.roles }));
      }
    } catch (err) {
      console.warn("Error fetching roles from API:", err);
    }
  }, []);

  const fetchFields = useCallback(async () => {
    try {
      const res = await fetch(withBasePath("/api/fields"), { cache: "no-store" });
      const data = await res.json();
      if (data.success && Array.isArray(data.fields)) {
        setFields(data.fields);
        localStorage.setItem(FIELDS_KEY, JSON.stringify(data.fields));
        window.dispatchEvent(new CustomEvent("tbm-fields-updated", { detail: data.fields }));
      }
    } catch (err) {
      console.warn("Error fetching fields from API:", err);
    }
  }, []);

  const fetchDepartments = useCallback(async () => {
    try {
      const res = await fetch(withBasePath("/api/departments"), { cache: "no-store" });
      const data = await res.json();
      if (data.success && Array.isArray(data.departments)) {
        setDepartments(data.departments);
        localStorage.setItem(DEPTS_KEY, JSON.stringify(data.departments));
        window.dispatchEvent(new CustomEvent("tbm-depts-updated", { detail: data.departments }));
      }
    } catch (err) {
      console.warn("Error fetching departments from API:", err);
    }
  }, []);

  useEffect(() => {
    if (isDash && session) {
      fetchApplicants();
      fetchRoles();
      fetchFields();
      fetchDepartments();

      const pollId = setInterval(() => {
        if (document.visibilityState === "visible") {
          fetchApplicants();
        }
      }, 20000);

      const onVis = () => {
        if (document.visibilityState === "visible") {
          fetchApplicants();
        }
      };
      document.addEventListener("visibilitychange", onVis);

      return () => {
        clearInterval(pollId);
        document.removeEventListener("visibilitychange", onVis);
      };
    }
  }, [isDash, session, fetchApplicants, fetchRoles, fetchFields, fetchDepartments]);

  const markApplicantsSeen = useCallback((idsToMark: string[]) => {
    setSeenIds((prev) => {
      const next = Array.from(new Set([...(prev || []), ...idsToMark]));
      seenIdsRef.current = next;
      try {
        localStorage.setItem(SEEN_APPS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const unseenApplicants = React.useMemo(() => {
    if (!seenIds) return [];
    const seenSet = new Set(seenIds);
    return applicants.filter((a) => !seenSet.has(a.id));
  }, [applicants, seenIds]);

  const handleLogin = (newSession: DashboardSession) => {
    setSession(newSession);
    localStorage.setItem(SESSION_KEY, JSON.stringify(newSession));
    setTab("overview");
    showToast(`Welcome, ${newSession.name || newSession.email}. Signed in as Admin.`);
  };

  const handleLogout = async () => {
    try {
      await fetch(withBasePath("/api/auth/logout"), { method: "POST" });
    } catch (e) {
      console.warn("Logout error:", e);
    }
    setSession(null);
    localStorage.removeItem(SESSION_KEY);
    showToast("Signed out.");
  };

  useEffect(() => {
    if (skipFirstTabSave.current) {
      skipFirstTabSave.current = false;
      return;
    }
    try {
      sessionStorage.setItem("tbm-dash-tab", tab);
    } catch {
      // ignore storage errors
    }
  }, [tab]);

  const handleViewSite = () => {
    if (isStandaloneDash) {
      window.open(PUBLIC_CAREERS_URL, "_blank", "noopener,noreferrer");
      return;
    }
    window.location.hash = "#top";
    setIsDash(false);
    document.body.classList.remove("dash");
    document.documentElement.classList.remove("is-dash");
  };

  // Every authorized team member is Admin (access to everything)
  const permission = PERMS.admin;

  // Handle stage update
  const handleUpdateStage = async (
    applicant: Applicant,
    newStage: ApplicationStage
  ) => {
    // 1. Optimistic update
    const updatedApp = {
      ...applicant,
      stage: newStage,
      notes: [
        ...(applicant.notes || []),
        {
          text: `Moved to ${newStage}.`,
          by: permission.label,
          at: new Date().toISOString(),
        },
      ],
    };

    setApplicants((prev) =>
      prev.map((a) => (a.id === applicant.id ? updatedApp : a))
    );
    if (selectedApp?.id === applicant.id) {
      setSelectedApp(updatedApp);
    }

    showToast(`${applicant.name.split(" ")[0]} moved to ${newStage}.`);

    // 2. Commit to PostgreSQL
    try {
      await fetch(withBasePath("/api/applicants"), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: applicant.id,
          stage: newStage,
          note: {
            text: `Moved to ${newStage}.`,
            by: permission.label,
          },
        }),
      });
    } catch (err) {
      console.warn("Failed to update stage in database:", err);
    }
  };

  // Handle score update
  const handleUpdateScore = async (
    applicant: Applicant,
    score: Record<string, number>
  ) => {
    const updatedApp = { ...applicant, score };
    setApplicants((prev) =>
      prev.map((a) => (a.id === applicant.id ? updatedApp : a))
    );
    if (selectedApp?.id === applicant.id) {
      setSelectedApp(updatedApp);
    }

    try {
      await fetch(withBasePath("/api/applicants"), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: applicant.id,
          score,
        }),
      });
    } catch (err) {
      console.warn("Failed to update score in database:", err);
    }
  };

  // Handle add note
  const handleAddNote = async (applicant: Applicant, noteText: string) => {
    const newNote = {
      text: noteText,
      by: permission.label,
      at: new Date().toISOString(),
    };
    const updatedApp = {
      ...applicant,
      notes: [...(applicant.notes || []), newNote],
    };

    setApplicants((prev) =>
      prev.map((a) => (a.id === applicant.id ? updatedApp : a))
    );
    if (selectedApp?.id === applicant.id) {
      setSelectedApp(updatedApp);
    }

    showToast("Note added.");

    try {
      await fetch(withBasePath("/api/applicants"), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: applicant.id,
          note: newNote,
        }),
      });
    } catch (err) {
      console.warn("Failed to add note to database:", err);
    }
  };

  const handleSaveRole = async (roleToSave: Role) => {
    setRoles((prev) => {
      const idx = prev.findIndex((r) => r.id === roleToSave.id);
      let updated: Role[];
      if (idx >= 0) {
        updated = [...prev];
        updated[idx] = roleToSave;
      } else {
        updated = [roleToSave, ...prev];
      }
      localStorage.setItem(ROLES_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent("tbm-roles-updated", { detail: updated }));
      return updated;
    });

    try {
      const res = await fetch(withBasePath("/api/roles"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(roleToSave),
      });
      if (!res.ok) {
        console.warn("Failed to persist role to database:", res.status);
      }
    } catch (err) {
      console.warn("Error saving role to database:", err);
    }
  };

  const handleUpdateFields = async (updatedFields: FormField[]) => {
    setFields(updatedFields);
    localStorage.setItem(FIELDS_KEY, JSON.stringify(updatedFields));
    window.dispatchEvent(new CustomEvent("tbm-fields-updated", { detail: updatedFields }));
    try {
      await fetch(withBasePath("/api/fields"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields: updatedFields }),
      });
    } catch (err) {
      console.warn("Error saving fields to database:", err);
    }
  };

  const handleUpdateDepartments = async (updatedDepts: string[]) => {
    setDepartments(updatedDepts);
    localStorage.setItem(DEPTS_KEY, JSON.stringify(updatedDepts));
    window.dispatchEvent(new CustomEvent("tbm-depts-updated", { detail: updatedDepts }));
    try {
      await fetch(withBasePath("/api/departments"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ departments: updatedDepts }),
      });
    } catch (err) {
      console.warn("Error saving departments to database:", err);
    }
  };

  return (
    <div id="dash" data-lenis-prevent>
      {!session ? (
        <DashboardLogin onLogin={handleLogin} onBackToSite={handleViewSite} />
      ) : (
        <>
          <DashboardHeader
            currentTab={tab}
            onTabChange={setTab}
            permission={permission}
            user={session || undefined}
            unseenCount={unseenApplicants.length}
            onMarkAllSeen={() => markApplicantsSeen(applicants.map((a) => a.id))}
            onViewSite={handleViewSite}
            onLogout={handleLogout}
          />

          <main className="dmain">
            <div className="wrap" id="dview">
              {tab === "overview" && (
                <OverviewView
                  applicants={applicants}
                  roles={roles}
                  permission={permission}
                />
              )}

              {tab === "applicants" && (
                <ApplicantsView
                  applicants={applicants}
                  roles={roles}
                  departments={departments}
                  permission={permission}
                  onSelectApplicant={setSelectedApp}
                />
              )}

              {tab === "pipeline" && (
                <PipelineView
                  applicants={applicants}
                  roles={roles}
                  departments={departments}
                  permission={permission}
                  onSelectApplicant={setSelectedApp}
                  onUpdateStage={handleUpdateStage}
                />
              )}

              {tab === "roles" && (
                <RolesView
                  roles={roles}
                  applicants={applicants}
                  departments={departments}
                  onSaveRole={handleSaveRole}
                  onToast={showToast}
                />
              )}

              {tab === "departments" && (
                <DepartmentsView
                  departments={departments}
                  roles={roles}
                  applicants={applicants}
                  onUpdateDepartments={handleUpdateDepartments}
                  onToast={showToast}
                />
              )}

              {tab === "form" && (
                <FormBuilderView
                  fields={fields}
                  roles={roles}
                  onUpdateFields={handleUpdateFields}
                  onPreviewForm={handleViewSite}
                  onToast={showToast}
                />
              )}

              {tab === "exports" && (
                <ExportsView
                  applicants={applicants}
                  roles={roles}
                  permission={permission}
                  onToast={showToast}
                />
              )}
            </div>
          </main>

          {/* Candidate Profile Drawer */}
          <ApplicantDrawer
            applicant={selectedApp}
            roles={roles}
            fields={fields}
            hidePay={permission.hidePay}
            onClose={() => setSelectedApp(null)}
            onUpdateStage={handleUpdateStage}
            onUpdateScore={handleUpdateScore}
            onAddNote={handleAddNote}
            onToast={showToast}
          />
        </>
      )}

      {/* Floating Status Toast */}
      <Toast message={toastMsg} isOpen={toastVisible} />
    </div>
  );
};

export default DashboardContainer;
