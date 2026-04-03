"use client";

export function QueueRowUrgencyBadge({ msRemaining, priority }: { msRemaining: number; priority: string }) {
  const overdue = msRemaining <= 0;
  const atRisk = msRemaining > 0 && msRemaining <= 15 * 60_000;
  const high = priority === "URGENT" || priority === "HIGH";

  const tone = overdue
    ? { border: "#fecaca", bg: "#fef2f2", color: "#991b1b", label: "Overdue" }
    : atRisk
      ? { border: "#fde68a", bg: "#fffbeb", color: "#92400e", label: "At risk" }
      : high
        ? { border: "#bfdbfe", bg: "#eff6ff", color: "#1d4ed8", label: "High" }
        : { border: "#d1fae5", bg: "#ecfdf5", color: "#065f46", label: "Normal" };

  return (
    <small style={{ border: `1px solid ${tone.border}`, background: tone.bg, color: tone.color, borderRadius: 999, padding: "2px 8px" }}>
      {tone.label}
    </small>
  );
}

