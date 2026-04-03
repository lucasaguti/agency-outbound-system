"use client";

import type { DashboardMetric } from "@/components/dashboard/dashboard-types";

export function HealthSummaryPanel({ metrics }: { metrics: DashboardMetric[] }) {
  if (metrics.length === 0) {
    return <p style={{ margin: 0, color: "#4b5563" }}>No health data is currently available.</p>;
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      {metrics.map((metric) => (
        <article key={metric.key} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 10, background: "#ffffff", display: "grid", gap: 3 }}>
          <strong>{metric.label}</strong>
          <small>{metric.value}</small>
          {metric.hint ? <small style={{ color: "#4b5563" }}>{metric.hint}</small> : null}
        </article>
      ))}
    </div>
  );
}

