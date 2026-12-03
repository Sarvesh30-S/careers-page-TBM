"use client";

import React, { useState } from "react";
import { Pencil } from "lucide-react";
import { FormField, Role } from "@/types";
import { STEPS, ROLES } from "@/data/data";
import { ApplicationModal } from "@/components/apply/ApplicationModal";

interface FormBuilderViewProps {
  fields: FormField[];
  roles?: Role[];
  onUpdateFields: (fields: FormField[]) => void;
  onPreviewForm: () => void;
  onToast: (msg: string) => void;
}

export const FormBuilderView: React.FC<FormBuilderViewProps> = ({
  fields,
  roles = ROLES,
  onUpdateFields,
  onToast,
}) => {
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  // Quick-add / edit drawer state triggered by the pencil button
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dLabel, setDLabel] = useState<string>("");
  const [dType, setDType] = useState<string>("short");
  const [dStep, setDStep] = useState<string>("about");
  const [dPlacement, setDPlacement] = useState<string>("end");
  const [dOptions, setDOptions] = useState<string>("");
  const [dRequired, setDRequired] = useState<boolean>(false);
  const [dError, setDError] = useState<string>("");

  const openNewDrawer = () => {
    setEditingId(null);
    setDLabel("");
    setDType("short");
    setDStep("about");
    setDPlacement("end");
    setDOptions("");
    setDRequired(false);
    setDError("");
    setIsDrawerOpen(true);
  };

  const openEditDrawer = (f: FormField) => {
    setEditingId(f.id);
    setDLabel(f.label);
    setDType(f.type === "text" ? "short" : f.type === "select" ? "dropdown" : f.type);
    setDStep(f.step);
    setDPlacement("end");
    setDOptions((f.options || []).join(", "));
    setDRequired(Boolean(f.required));
    setDError("");
    setIsDrawerOpen(true);
  };

  const handleSaveDrawer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dLabel.trim()) {
      setDError("Write the question first.");
      return;
    }
    const opts = dOptions
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (dType === "dropdown" && opts.length < 2) {
      setDError("Add at least two options.");
      return;
    }

    const mappedType = (dType === "short" ? "text" : dType) as FormField["type"];

    if (editingId) {
      const existing = fields.find((f) => f.id === editingId);
      if (!existing) return;
      const updatedField: FormField = {
        ...existing,
        step: existing.locked ? existing.step : dStep,
        label: dLabel.trim(),
        type: existing.locked ? existing.type : mappedType,
        options: opts.length ? opts : undefined,
        required: existing.locked ? existing.required : dRequired,
      };
      const updated = fields.map((f) => (f.id === editingId ? updatedField : f));
      onUpdateFields(updated);
      setIsDrawerOpen(false);
      onToast("Question updated on the live form.");
      return;
    }

    const newField: FormField = {
      step: dStep,
      id: "c" + Date.now().toString(36),
      label: dLabel.trim(),
      type: mappedType,
      options: opts.length ? opts : undefined,
      required: dRequired,
      on: true,
      custom: true,
    };

    const next = [...fields];
    if (dPlacement === "start") {
      const firstIdx = next.findIndex((f) => f.step === dStep);
      if (firstIdx >= 0) next.splice(firstIdx, 0, newField);
      else next.push(newField);
    } else if (dPlacement.startsWith("after:")) {
      const afterId = dPlacement.slice(6);
      const afterIdx = next.findIndex((f) => f.id === afterId);
      if (afterIdx >= 0) next.splice(afterIdx + 1, 0, newField);
      else next.push(newField);
    } else {
      const lastIdx = next.map((f) => f.step).lastIndexOf(dStep);
      if (lastIdx >= 0) next.splice(lastIdx + 1, 0, newField);
      else next.push(newField);
    }

    onUpdateFields(next);
    setIsDrawerOpen(false);
    onToast("Question added to the live form.");
  };

  const typesMap: Record<string, string> = {
    text: "Short text",
    email: "Email",
    tel: "Phone",
    number: "Number",
    select: "Dropdown",
    dropdown: "Dropdown",
    yesno: "Yes / No",
    date: "Date",
    long: "Long answer",
    url: "Link",
    link: "Link",
    file: "File",
    langs: "Multi-select",
    consent: "Consent",
    dept: "Department",
    role: "Role",
    short: "Short text",
  };

  const handleToggleShown = (id: string, checked: boolean) => {
    const updated = fields.map((f) => {
      if (f.id === id) {
        return {
          ...f,
          on: checked,
          required: checked ? f.required : false,
        };
      }
      return f;
    });
    onUpdateFields(updated);
    onToast("Field updated. Live form synced.");
  };

  const handleToggleRequired = (id: string, checked: boolean) => {
    const updated = fields.map((f) => {
      if (f.id === id) {
        return {
          ...f,
          required: checked,
        };
      }
      return f;
    });
    onUpdateFields(updated);
    onToast("Field updated. Live form synced.");
  };

  const handleMove = (id: string, direction: "up" | "down") => {
    const i = fields.findIndex((f) => f.id === id);
    if (i < 0) return;
    const f = fields[i];

    // Filter fields on the same step
    const sameStepIndices = fields
      .map((x, j) => (x.step === f.step ? j : -1))
      .filter((j) => j >= 0);

    const posInStep = sameStepIndices.indexOf(i);
    const targetPosInStep = posInStep + (direction === "up" ? -1 : 1);
    if (targetPosInStep < 0 || targetPosInStep >= sameStepIndices.length) return;

    const targetIndex = sameStepIndices[targetPosInStep];
    const copy = [...fields];
    copy[i] = fields[targetIndex];
    copy[targetIndex] = fields[i];

    onUpdateFields(copy);
    onToast("Field order updated.");
  };

  const handleDeleteField = (id: string) => {
    const updated = fields.filter((f) => f.id !== id);
    onUpdateFields(updated);
    onToast("Field removed from the live form.");
  };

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
          <h1>Application form</h1>
          <p className="dsub">
            Toggle, require or reorder fields. Changes go live on the public form
            instantly.
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          <button
            className="btn ghost"
            type="button"
            data-quick-question
            aria-label="Add or edit question"
            title="Create a new question"
            onClick={openNewDrawer}
            style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}
          >
            <Pencil size={15} aria-hidden="true" />
            <span>Edit</span>
          </button>
          <button
            className="btn primary"
            type="button"
            data-preview
            onClick={() => setIsPreviewOpen(true)}
          >
            Preview live form <span className="arr" aria-hidden="true">→</span>
          </button>
        </div>
      </div>

      {STEPS.map((s) => {
        const stepFields = fields.filter((f) => f.step === s.id);
        const shownCount = stepFields.filter((f) => f.on).length;

        return (
          <section key={s.id} className="fb-step">
            <h3>
              {s.label}{" "}
              <span className="muted" style={{ fontWeight: 400 }}>
                · {shownCount} shown
              </span>
            </h3>

            {stepFields.map((f) => (
              <div key={f.id} className="fbrow" data-fid={f.id}>
                <span>
                  {f.label}
                  {f.custom && (
                    <span className="muted small"> (custom)</span>
                  )}
                </span>
                <span className="t">{typesMap[f.type] || f.type}</span>

                <label className="sw">
                  <input
                    type="checkbox"
                    checked={f.on}
                    disabled={f.locked}
                    aria-label={`Show ${f.label}`}
                    onChange={(e) => handleToggleShown(f.id, e.target.checked)}
                  />
                  Shown
                </label>

                <label className="sw">
                  <input
                    type="checkbox"
                    checked={f.required}
                    disabled={f.locked || !f.on}
                    aria-label={`Require ${f.label}`}
                    onChange={(e) =>
                      handleToggleRequired(f.id, e.target.checked)
                    }
                  />
                  Required
                </label>

                <span className="mv">
                  <button
                    type="button"
                    aria-label={`Move ${f.label} up`}
                    onClick={() => handleMove(f.id, "up")}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${f.label} down`}
                    onClick={() => handleMove(f.id, "down")}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit ${f.label}`}
                    title="Edit question"
                    onClick={() => openEditDrawer(f)}
                  >
                    ✎
                  </button>
                  {!f.locked && (
                    <button
                      type="button"
                      aria-label={`Delete ${f.label}`}
                      title="Delete question"
                      onClick={() => handleDeleteField(f.id)}
                    >
                      ×
                    </button>
                  )}
                </span>
              </div>
            ))}
          </section>
        );
      })}

      {/* Quick Add / Edit Question Drawer */}
      <div
        className={`scrim ${isDrawerOpen ? "on" : ""}`}
        onClick={() => setIsDrawerOpen(false)}
      />
      <aside
        className={`drawer panel ${isDrawerOpen ? "on" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={editingId ? "Edit question" : "New question"}
      >
        {isDrawerOpen && (
          <>
            <div className="dh">
              <div>
                <b>{editingId ? "Edit question" : "Add a new question"}</b>
                <p className="muted small" style={{ margin: "4px 0 0", fontWeight: 400 }}>
                  Choose the question, answer format, and exact section on the live form.
                </p>
              </div>
              <button
                className="x"
                type="button"
                aria-label="Close"
                onClick={() => setIsDrawerOpen(false)}
              >
                ×
              </button>
            </div>
            <form
              id="qdrawerform"
              className="db"
              onSubmit={handleSaveDrawer}
              style={{
                display: "grid",
                gap: "18px",
                alignContent: "start",
              }}
            >
              <div className="field">
                <label htmlFor="dq-label">Question</label>
                <input
                  id="dq-label"
                  type="text"
                  placeholder="e.g. Share a campaign you'd rebuild from scratch"
                  value={dLabel}
                  onChange={(e) => setDLabel(e.target.value)}
                />
              </div>

              <div className="two">
                <div className="field">
                  <label htmlFor="dq-type">Answer type</label>
                  <select
                    id="dq-type"
                    value={dType}
                    disabled={Boolean(editingId && fields.find((f) => f.id === editingId)?.locked)}
                    onChange={(e) => setDType(e.target.value)}
                  >
                    <option value="short">Short answer</option>
                    <option value="long">Long answer</option>
                    <option value="number">Number</option>
                    <option value="link">Link</option>
                    <option value="yesno">Yes / No</option>
                    <option value="dropdown">Dropdown</option>
                    {!["short", "text", "long", "number", "link", "url", "yesno", "dropdown", "select"].includes(dType) && (
                      <option value={dType}>{typesMap[dType] || dType}</option>
                    )}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="dq-step">Section (Step)</label>
                  <select
                    id="dq-step"
                    value={dStep}
                    disabled={Boolean(editingId && fields.find((f) => f.id === editingId)?.locked)}
                    onChange={(e) => {
                      setDStep(e.target.value);
                      setDPlacement("end");
                    }}
                  >
                    {STEPS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!editingId && (
                <div className="field">
                  <label htmlFor="dq-place">Position in section</label>
                  <select
                    id="dq-place"
                    value={dPlacement}
                    onChange={(e) => setDPlacement(e.target.value)}
                  >
                    <option value="end">At the end of this section</option>
                    <option value="start">At the top of this section</option>
                    {fields
                      .filter((f) => f.step === dStep)
                      .map((f) => (
                        <option key={f.id} value={`after:${f.id}`}>
                          After &ldquo;{f.label}&rdquo;
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {dType === "dropdown" && (
                <div className="field">
                  <label htmlFor="dq-opts">Options</label>
                  <input
                    id="dq-opts"
                    type="text"
                    placeholder="Comma separated, e.g. Option A, Option B"
                    value={dOptions}
                    onChange={(e) => setDOptions(e.target.value)}
                  />
                </div>
              )}

              <label className="check">
                <input
                  type="checkbox"
                  checked={dRequired}
                  onChange={(e) => setDRequired(e.target.checked)}
                />{" "}
                Required
              </label>

              {dError && (
                <p className="err" aria-live="polite">
                  {dError}
                </p>
              )}
            </form>

            <div className="df" style={{ justifyContent: "flex-end", gap: "10px" }}>
              <button
                className="btn ghost"
                type="button"
                onClick={() => setIsDrawerOpen(false)}
              >
                Cancel
              </button>
              <button className="btn primary" type="submit" form="qdrawerform">
                {editingId ? "Save changes" : "Add to section"}
              </button>
            </div>
          </>
        )}
      </aside>

      <ApplicationModal
        isOpen={isPreviewOpen}
        roleId={null}
        roles={roles}
        fields={fields}
        previewMode
        onClose={() => setIsPreviewOpen(false)}
        onToast={onToast}
      />
    </div>
  );
};

export default FormBuilderView;
