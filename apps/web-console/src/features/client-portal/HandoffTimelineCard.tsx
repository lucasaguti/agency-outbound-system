"use client";

export function HandoffTimelineCard({
  title,
  stateLabel,
  scheduleLabel,
  updatedAt,
  note
}: {
  title: string;
  stateLabel: string;
  scheduleLabel: string;
  updatedAt: string;
  note: string;
}) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 12, background: "#ffffff", display: "grid", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <strong>{title}</strong>
        <small style={{ color: "#374151" }}>{stateLabel}</small>
      </div>
      <small style={{ color: "#4b5563" }}>{scheduleLabel}</small>
      <p style={{ margin: 0, color: "#4b5563" }}>{note}</p>
      <small style={{ color: "#6b7280" }}>Latest update: {updatedAt}</small>
    </article>
  );
}

