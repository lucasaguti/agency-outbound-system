"use client";

import { StatusBadge } from "@/components/data-ops/status-badge";
import { asNumber, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";

export function RunStatusCard({ run, title }: { run: Record<string, unknown>; title: string }) {
  const counters = asObject(run.countersSummary);
  const sourceExecutions = Array.isArray(run.sourceExecutions) ? run.sourceExecutions.length : 0;

  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
      <h2 style={{ margin: 0 }}>{title}</h2>
      <p style={{ margin: 0 }}>
        <strong>Run ID:</strong> {asString(run.id)}
      </p>
      <p style={{ margin: 0 }}>
        <strong>Status:</strong> <StatusBadge status={asString(run.status, "unknown")} />
      </p>
      <p style={{ margin: 0 }}>
        <strong>Requested by:</strong> {asString(run.requestedBy)}
      </p>
      <p style={{ margin: 0 }}>
        <strong>Created:</strong> {isoOrDash(run.createdAt)}
      </p>
      <p style={{ margin: 0 }}>
        <strong>Completed:</strong> {isoOrDash(run.completedAt)}
      </p>
      <p style={{ margin: 0 }}>
        <strong>Dry run:</strong> {run.dryRun === true ? "yes" : "no"}
      </p>
      <p style={{ margin: 0 }}>
        <strong>Source executions:</strong> {sourceExecutions}
      </p>
      {Object.keys(counters).length > 0 ? (
        <p style={{ margin: 0 }}>
          <strong>Total candidate events:</strong>{" "}
          {Object.values(counters).reduce<number>((acc, value) => acc + asNumber(value, 0), 0)}
        </p>
      ) : null}
    </article>
  );
}

