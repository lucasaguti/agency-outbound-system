"use client";

import { getStatusPresentation, type StatusSemanticCategory } from "@/components/status/status-presentation";

export function StatusBadge({ status, category }: { status: string; category?: StatusSemanticCategory }) {
  const presentation = getStatusPresentation({ status, category });
  const colors = presentation.tone;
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
      {presentation.label || "unknown"}
    </span>
  );
}

