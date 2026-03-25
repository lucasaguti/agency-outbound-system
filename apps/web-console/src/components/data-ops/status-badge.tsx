"use client";

function tone(status: string): { fg: string; bg: string; border: string } {
  const s = status.toLowerCase();
  if (s.includes("review_required") || s.includes("watch") || s.includes("constrained")) {
    return { fg: "#92400e", bg: "#fffbeb", border: "#fcd34d" };
  }
  if (s.includes("rejected") || s.includes("suppressed") || s.includes("exhausted") || s.includes("blocked")) {
    return { fg: "#991b1b", bg: "#fef2f2", border: "#fecaca" };
  }
  if (s.includes("approved") || s.includes("sendable") || s.includes("normal") || s.includes("active")) {
    return { fg: "#166534", bg: "#f0fdf4", border: "#86efac" };
  }
  return { fg: "#334155", bg: "#f8fafc", border: "#cbd5e1" };
}

export function StatusBadge({ status }: { status: string }) {
  const colors = tone(status);
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        border: `1px solid ${colors.border}`,
        background: colors.bg,
        color: colors.fg,
        borderRadius: 999,
        padding: "2px 8px",
        fontSize: 12,
        fontWeight: 600
      }}
    >
      {status || "unknown"}
    </span>
  );
}

