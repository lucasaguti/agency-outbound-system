"use client";

import { asObject } from "@/features/data-ops/shared/value-utils";

export function ProvenanceBlock({ value }: { value: unknown }) {
  const payload = asObject(value);
  const entries = Object.entries(payload);
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
      <h3 style={{ marginTop: 0 }}>Provenance</h3>
      {entries.length === 0 ? <p style={{ margin: 0 }}>No provenance metadata available.</p> : null}
      {entries.length > 0 ? (
        <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 12 }}>{JSON.stringify(payload, null, 2)}</pre>
      ) : null}
    </article>
  );
}

