"use client";

import { ProvenanceBlock } from "@/components/data-ops/provenance-block";
import { asObject, asString } from "@/features/data-ops/shared/value-utils";

export function CandidateEvidencePanel({
  sourceProvenance,
  inferredEvidence,
  title = "Candidate evidence"
}: {
  sourceProvenance: unknown;
  inferredEvidence?: unknown;
  title?: string;
}) {
  const inferred = asObject(inferredEvidence);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>{title}</h2>
        <p style={{ margin: "4px 0" }}>
          <strong>Adapter/source:</strong> {asString(asObject(sourceProvenance).adapter, asString(asObject(sourceProvenance).sourceName))}
        </p>
      </article>
      <ProvenanceBlock value={sourceProvenance} />
      {Object.keys(inferred).length > 0 ? <ProvenanceBlock value={inferred} /> : null}
    </section>
  );
}

