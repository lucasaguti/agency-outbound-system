"use client";

import { EvidenceReferenceList } from "@/components/observability/evidence-reference-list";
import type { MutationEvidence } from "@/components/observability/evidence-utils";

export function MutationStatus({
  error,
  notice,
  onRetry,
  evidence,
  guidance
}: {
  error: string | null;
  notice: string | null;
  onRetry?: () => void;
  evidence?: MutationEvidence | null;
  guidance?: string | null;
}) {
  return (
    <>
      {error ? (
        <div style={{ border: "1px solid #fecaca", borderRadius: 8, background: "#fef2f2", padding: 10 }}>
          <p style={{ marginTop: 0 }}>Error: {error}</p>
          {guidance ? <p style={{ marginTop: 0, marginBottom: 8, color: "#7f1d1d" }}>{guidance}</p> : null}
          <EvidenceReferenceList evidence={evidence} />
          {onRetry ? (
            <button type="button" onClick={onRetry}>
              Retry
            </button>
          ) : null}
        </div>
      ) : null}
      {notice ? (
        <div style={{ border: "1px solid #86efac", borderRadius: 8, background: "#f0fdf4", padding: 10 }}>
          <div>{notice}</div>
          {guidance ? <div style={{ marginTop: 6, color: "#166534" }}>{guidance}</div> : null}
          <EvidenceReferenceList evidence={evidence} />
        </div>
      ) : null}
    </>
  );
}

