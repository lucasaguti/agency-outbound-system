"use client";

import { EvidenceReferenceList } from "@/components/observability/evidence-reference-list";
import type { MutationEvidence } from "@/components/observability/evidence-utils";

export function EvidenceSummaryPanel({
  evidence,
  title = "Evidence summary"
}: {
  evidence: MutationEvidence | null;
  title?: string;
}) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#ffffff", display: "grid", gap: 8 }}>
      <h2 style={{ margin: 0 }}>{title}</h2>
      {!evidence ? <small style={{ color: "#4b5563" }}>No mutation evidence captured in this session.</small> : null}
      <EvidenceReferenceList evidence={evidence} />
    </article>
  );
}

