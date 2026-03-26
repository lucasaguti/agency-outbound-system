"use client";

import { asString } from "@/features/data-ops/shared/value-utils";

const STEPS = [
  "account_ingestion",
  "secondary_validation",
  "contact_discovery",
  "llm_assist",
  "exception_review",
  "sendable_summary"
] as const;

export function IngestionLifecycleTimeline({ stage }: { stage?: unknown }) {
  const active = asString(stage, "account_ingestion");
  const activeIndex = Math.max(0, STEPS.findIndex((step) => step === active));

  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
      <h3 style={{ marginTop: 0 }}>Ingestion lifecycle</h3>
      <ol style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>
        {STEPS.map((step, index) => {
          const done = index < activeIndex;
          const current = index === activeIndex;
          return (
            <li key={step} style={{ color: done ? "#166534" : current ? "#1d4ed8" : "#64748b", fontWeight: current ? 700 : 500 }}>
              {step}
            </li>
          );
        })}
      </ol>
    </article>
  );
}

