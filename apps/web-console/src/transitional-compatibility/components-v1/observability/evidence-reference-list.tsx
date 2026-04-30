"use client";

import type { MutationEvidence } from "@/components/observability/evidence-utils";

export function EvidenceReferenceList({ evidence }: { evidence: MutationEvidence | null | undefined }) {
  if (!evidence) return null;

  const rows: Array<{ label: string; value?: string }> = [
    { label: "requestId", value: evidence.requestId },
    { label: "eventId", value: evidence.eventId },
    { label: "jobId", value: evidence.jobId },
    { label: "entityId", value: evidence.entityId }
  ].filter((row) => typeof row.value === "string" && row.value.length > 0) as Array<{ label: string; value: string }>;

  if (rows.length === 0) return null;

  return (
    <div style={{ marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap" }}>
      {rows.map((row) => (
        <span
          key={row.label}
          style={{
            border: "1px solid #d1d5db",
            borderRadius: 999,
            padding: "2px 8px",
            background: "#f8fafc",
            fontSize: 12
          }}
        >
          {row.label}: {row.value}
        </span>
      ))}
    </div>
  );
}

