"use client";

import { FormEvent, useState } from "react";

export function ReviewActionPanel({
  onSubmit,
  approveLabel = "approve",
  rejectLabel = "reject",
  allowAdditional = false
}: {
  onSubmit: (input: { action: string; reason?: string }) => Promise<void>;
  approveLabel?: string;
  rejectLabel?: string;
  allowAdditional?: boolean;
}) {
  const [action, setAction] = useState<string>(approveLabel);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({ action, reason: reason.trim() || undefined });
      setReason("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
      <h3 style={{ margin: 0 }}>Review action</h3>
      <label>
        Action
        <br />
        <select value={action} onChange={(e) => setAction(e.target.value)} disabled={submitting}>
          <option value={approveLabel}>{approveLabel}</option>
          <option value={rejectLabel}>{rejectLabel}</option>
          {allowAdditional ? <option value="mark_invalid">mark_invalid</option> : null}
          {allowAdditional ? <option value="mark_duplicate">mark_duplicate</option> : null}
        </select>
      </label>
      <label>
        Reason
        <br />
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} disabled={submitting} />
      </label>
      <div>
        <button type="submit" disabled={submitting}>
          {submitting ? "Applying…" : "Apply review action"}
        </button>
      </div>
    </form>
  );
}

