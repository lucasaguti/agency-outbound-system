"use client";

import { useState, type FormEvent } from "react";

export function ManualReplyForm({
  disabled,
  onSubmit
}: {
  disabled?: boolean;
  onSubmit: (input: { subject: string; body: string }) => Promise<void>;
}) {
  const [subject, setSubject] = useState("Re: Follow-up");
  const [body, setBody] = useState("Thanks for the reply — operator follow-up in progress.");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || submitting) return;
    setSubmitting(true);
    await onSubmit({ subject, body });
    setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "grid", gap: 8 }}>
      <label>
        Subject
        <input value={subject} onChange={(e) => setSubject(e.target.value)} required style={{ width: "100%" }} />
      </label>
      <label>
        Body
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} required style={{ width: "100%" }} />
      </label>
      <button type="submit" disabled={disabled || submitting}>
        {submitting ? "Sending…" : "Send manual reply"}
      </button>
    </form>
  );
}

