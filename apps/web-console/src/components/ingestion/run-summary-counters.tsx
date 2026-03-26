"use client";

import { asNumber, asObject } from "@/features/data-ops/shared/value-utils";

const COUNTER_KEYS = ["imported", "validated", "duplicate", "reviewRequired", "rejected", "invalid", "error", "discovered", "verified"];

export function RunSummaryCounters({ counters }: { counters: unknown }) {
  const obj = asObject(counters);
  const entries = COUNTER_KEYS.filter((key) => key in obj).map((key) => [key, asNumber(obj[key], 0)] as const);

  if (entries.length === 0) {
    return (
      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
        <h3 style={{ marginTop: 0 }}>Run counters</h3>
        <p style={{ marginBottom: 0 }}>No counters available.</p>
      </article>
    );
  }

  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
      <h3 style={{ marginTop: 0 }}>Run counters</h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))", gap: 8 }}>
        {entries.map(([key, value]) => (
          <div key={key} style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 8, background: "#ffffff" }}>
            <div style={{ fontSize: 12, color: "#64748b", textTransform: "capitalize" }}>{key}</div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>{value}</div>
          </div>
        ))}
      </div>
    </article>
  );
}

