"use client";

import { useState, type FormEvent } from "react";

type HandoffOption = { id: string; status?: string };

export function CreateHandoffForm({
  disabled,
  onSubmit
}: {
  disabled?: boolean;
  onSubmit: (input: { handoffType: string; qualificationStatus: string; notes?: string }) => Promise<void>;
}) {
  const [handoffType, setHandoffType] = useState("CALL");
  const [qualificationStatus, setQualificationStatus] = useState("PENDING_REVIEW");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || submitting) return;
    setSubmitting(true);
    await onSubmit({ handoffType, qualificationStatus, notes: notes || undefined });
    setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "grid", gap: 8 }}>
      <label>
        Handoff type
        <input value={handoffType} onChange={(e) => setHandoffType(e.target.value)} required style={{ width: "100%" }} />
      </label>
      <label>
        Qualification status
        <select value={qualificationStatus} onChange={(e) => setQualificationStatus(e.target.value)} style={{ width: "100%" }}>
          <option value="PENDING_REVIEW">PENDING_REVIEW</option>
          <option value="QUALIFIED">QUALIFIED</option>
          <option value="UNQUALIFIED">UNQUALIFIED</option>
        </select>
      </label>
      <label>
        Notes
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} style={{ width: "100%" }} />
      </label>
      <button type="submit" disabled={disabled || submitting}>
        {submitting ? "Creating…" : "Create handoff"}
      </button>
    </form>
  );
}

export function UpdateHandoffForm({
  disabled,
  options,
  selected,
  onSelectedChange,
  onSubmit
}: {
  disabled?: boolean;
  options: HandoffOption[];
  selected: string;
  onSelectedChange: (id: string) => void;
  onSubmit: (input: { handoffId: string; status: string }) => Promise<void>;
}) {
  const [status, setStatus] = useState("SCHEDULED");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || disabled || submitting) return;
    setSubmitting(true);
    await onSubmit({ handoffId: selected, status });
    setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "grid", gap: 8 }}>
      <label>
        Handoff
        <select value={selected} onChange={(e) => onSelectedChange(e.target.value)} style={{ width: "100%" }}>
          <option value="">Select handoff</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.id} ({option.status ?? "UNKNOWN"})
            </option>
          ))}
        </select>
      </label>
      <label>
        Next status
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: "100%" }}>
          <option value="SCHEDULED">SCHEDULED</option>
          <option value="HELD">HELD</option>
          <option value="DISQUALIFIED">DISQUALIFIED</option>
          <option value="NO_SHOW">NO_SHOW</option>
          <option value="CANCELED">CANCELED</option>
          <option value="CLOSED_NO_ACTION">CLOSED_NO_ACTION</option>
        </select>
      </label>
      <button type="submit" disabled={disabled || submitting || !selected}>
        {submitting ? "Updating…" : "Update handoff"}
      </button>
    </form>
  );
}

