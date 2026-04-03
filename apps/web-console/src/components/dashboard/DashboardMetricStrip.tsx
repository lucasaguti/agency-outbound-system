"use client";

import type { DashboardMetric } from "@/components/dashboard/dashboard-types";

function toneStyles(tone: DashboardMetric["tone"]) {
  if (tone === "warn") return { border: "#fcd34d", background: "#fffbeb", color: "#92400e" };
  if (tone === "degraded") return { border: "#fdba74", background: "#fff7ed", color: "#9a3412" };
  if (tone === "down") return { border: "#fecaca", background: "#fef2f2", color: "#991b1b" };
  if (tone === "ok") return { border: "#bbf7d0", background: "#f0fdf4", color: "#166534" };
  return { border: "#e5e7eb", background: "#ffffff", color: "#111827" };
}

export function DashboardMetricStrip({ metrics }: { metrics: DashboardMetric[] }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 8 }}>
      {metrics.map((metric) => {
        const tone = toneStyles(metric.tone);
        return (
          <article key={metric.key} style={{ border: `1px solid ${tone.border}`, borderRadius: 10, padding: 10, background: tone.background, color: tone.color, display: "grid", gap: 4 }}>
            <small>{metric.label}</small>
            <strong style={{ fontSize: 18 }}>{metric.value}</strong>
            {metric.hint ? <small style={{ opacity: 0.9 }}>{metric.hint}</small> : null}
          </article>
        );
      })}
    </div>
  );
}

