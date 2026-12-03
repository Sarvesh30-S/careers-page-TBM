"use client";

import React, { useState } from "react";
import { Applicant, Role } from "@/types";

interface DepartmentsViewProps {
  departments: string[];
  roles: Role[];
  applicants: Applicant[];
  onUpdateDepartments: (departments: string[]) => void;
  onToast: (msg: string) => void;
}

export const DepartmentsView: React.FC<DepartmentsViewProps> = ({
  departments,
  roles,
  applicants,
  onUpdateDepartments,
  onToast,
}) => {
  const [newDept, setNewDept] = useState("");
  const [error, setError] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newDept.trim();
    if (!trimmed) {
      setError("Enter a department name.");
      return;
    }
    if (departments.some((d) => d.toLowerCase() === trimmed.toLowerCase())) {
      setError("That department already exists.");
      return;
    }

    onUpdateDepartments([...departments, trimmed]);
    setNewDept("");
    setError("");
    onToast(`Department "${trimmed}" added.`);
  };

  const handleDelete = (dept: string) => {
    const updated = departments.filter((d) => d !== dept);
    onUpdateDepartments(updated);
    onToast(`Department "${dept}" removed.`);
  };

  return (
    <div>
      <h1>Departments</h1>
      <p className="dsub">
        Create new departments or remove existing ones. Changes update Roles, Pipeline,
        and the public careers page.
      </p>

      <form
        onSubmit={handleAdd}
        style={{
          display: "flex",
          gap: "12px",
          alignItems: "flex-end",
          flexWrap: "wrap",
          margin: "20px 0 24px",
          maxWidth: "560px",
        }}
      >
        <div className="field" style={{ flex: "1 1 260px", margin: 0 }}>
          <label htmlFor="new-dept-input">New department name</label>
          <input
            id="new-dept-input"
            type="text"
            placeholder="e.g. Performance Marketing"
            value={newDept}
            onChange={(e) => {
              setNewDept(e.target.value);
              if (error) setError("");
            }}
          />
        </div>
        <button className="btn primary" type="submit">
          Add department
        </button>
      </form>

      {error && (
        <p className="err" style={{ marginBottom: "16px" }} aria-live="polite">
          {error}
        </p>
      )}

      <div className="tablewrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Department</th>
              <th className="num">Open roles</th>
              <th className="num" style={{ paddingRight: 28 }}>Applicants</th>
              <th style={{ textAlign: "right" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {departments.length === 0 ? (
              <tr>
                <td colSpan={4} className="muted">
                  No departments configured yet.
                </td>
              </tr>
            ) : (
              departments.map((dept) => {
                const openRolesCount = roles.filter(
                  (r) => r.dept === dept && r.status === "Open"
                ).length;
                const appCount = applicants.filter((a) => {
                  const r = roles.find((x) => x.id === a.role);
                  return (r?.dept || a.dept) === dept;
                }).length;

                return (
                  <tr key={dept}>
                    <td>
                      <strong>{dept}</strong>
                    </td>
                    <td className="num">{openRolesCount}</td>
                    <td className="num" style={{ paddingRight: 28 }}>{appCount}</td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => handleDelete(dept)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DepartmentsView;
