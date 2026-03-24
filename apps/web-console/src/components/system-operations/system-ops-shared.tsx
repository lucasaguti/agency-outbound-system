import React from "react";

export type BadgeTone = "neutral" | "ok" | "warn" | "bad";

const toneStyleMap: Record<BadgeTone, { color: string; background: string; border: string }> = {
  neutral: { color: "#374151", background: "#f3f4f6", border: "#d1d5db" },
  ok: { color: "#065f46", background: "#ecfdf5", border: "#a7f3d0" },
  warn: { color: "#92400e", background: "#fffbeb", border: "#fcd34d" },
  bad: { color: "#991b1b", background: "#fef2f2", border: "#fecaca" }
};

export function toneForStatus(status: string | undefined | null): BadgeTone {
  if (!status) return "neutral";
  const normalized = status.toLowerCase();
  if (["ok", "online", "passed", "healthy"].includes(normalized)) return "ok";
  if (["warn", "warning", "degraded", "stale"].includes(normalized)) return "warn";
  if (["failed", "error", "down"].includes(normalized)) return "bad";
  return "neutral";
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export const StatusPill: React.FC<{ label?: string; status: string | undefined | null }> = ({ label, status }) => {
  const tone = toneForStatus(status);
  const style = toneStyleMap[tone];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        border: `1px solid ${style.border}`,
        background: style.background,
        color: style.color,
        borderRadius: 999,
        padding: "2px 8px",
        fontSize: 12,
        lineHeight: 1.6,
        fontWeight: 600
      }}
    >
      {label ? `${label}:` : null} {status ?? "unknown"}
    </span>
  );
};

