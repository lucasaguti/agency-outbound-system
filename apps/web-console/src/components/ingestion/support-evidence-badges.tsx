"use client";

import { StatusBadge } from "@/components/data-ops/status-badge";
import { asString } from "@/features/data-ops/shared/value-utils";

export function SupportEvidenceBadges({
  status,
  llmAssistStatus,
  supportStatus
}: {
  status?: unknown;
  llmAssistStatus?: unknown;
  supportStatus?: unknown;
}) {
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <StatusBadge status={asString(status, "unknown")} />
      <StatusBadge status={asString(llmAssistStatus, "unknown")} />
      <StatusBadge status={asString(supportStatus, "unknown")} />
    </div>
  );
}

