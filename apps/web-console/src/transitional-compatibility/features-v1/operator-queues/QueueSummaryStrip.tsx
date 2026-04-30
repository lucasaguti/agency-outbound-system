"use client";

export function QueueSummaryStrip({
  total,
  overdue,
  atRisk,
  unassigned
}: {
  total: number;
  overdue: number;
  atRisk: number;
  unassigned: number;
}) {
  const cards = [
    { label: "Total", value: total, tone: { border: "#e5e7eb", bg: "#ffffff", color: "#111827" } },
    { label: "Overdue", value: overdue, tone: { border: "#fecaca", bg: "#fef2f2", color: "#991b1b" } },
    { label: "At risk", value: atRisk, tone: { border: "#fde68a", bg: "#fffbeb", color: "#92400e" } },
    { label: "Unassigned", value: unassigned, tone: { border: "#bfdbfe", bg: "#eff6ff", color: "#1d4ed8" } }
  ];

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 8 }}>
      {cards.map((card) => (
        <article key={card.label} style={{ border: `1px solid ${card.tone.border}`, borderRadius: 8, background: card.tone.bg, color: card.tone.color, padding: 10, display: "grid", gap: 2 }}>
          <small>{card.label}</small>
          <strong>{card.value}</strong>
        </article>
      ))}
    </div>
  );
}

