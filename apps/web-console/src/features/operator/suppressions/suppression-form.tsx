"use client";

import { useState, type FormEvent } from "react";

export function SuppressionForm({
  disabled,
  onSubmit
}: {
  disabled?: boolean;
  onSubmit: (input: { scope: "CLIENT" | "CAMPAIGN"; reason: string }) => Promise<void>;
}) {
  const [scope, setScope] = useState<"CLIENT" | "CAMPAIGN">("CAMPAIGN");
  const [reason, setReason] = useState("COOLDOWN");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || submitting) return;
    setSubmitting(true);
    await onSubmit({ scope, reason });
    setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "grid", gap: 8 }}>
      <label>
        Scope
        <select value={scope} onChange={(e) => setScope(e.target.value as "CLIENT" | "CAMPAIGN")}> 
          <option value="CAMPAIGN">CAMPAIGN</option>
          <option value="CLIENT">CLIENT</option>
        </select>
      </label>
      <label>
        Reason
        <select value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="COOLDOWN">COOLDOWN</option>
          <option value="DUPLICATE">DUPLICATE</option>
          <option value="EXISTING_CUSTOMER">EXISTING_CUSTOMER</option>
          <option value="EXCLUDED_ACCOUNT">EXCLUDED_ACCOUNT</option>
          <option value="DO_NOT_CONTACT">DO_NOT_CONTACT</option>
        </select>
      </label>
      <button type="submit" disabled={disabled || submitting}>
        {submitting ? "Applying…" : "Apply suppression"}
      </button>
    </form>
  );
}

