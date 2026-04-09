"use client";

import type { SystemHealthSnapshot } from "@/features/system-operations/api/system-operations-api";
import type { DataAgeState } from "@/lib/observability/data-age";
import {
  DEFAULT_CHANGE_HIGHLIGHT_DWELL_MS,
  buildMetricHighlights,
  toActiveHighlights
} from "@/lib/observability/change-highlighting";
import {
  describeBacklogAgeState,
  describePanelTrustState,
  resolvePanelTrustState
} from "@/lib/observability/runtime-state-taxonomy";

function formatAgeMinutes(ms: number | null | undefined): string {
  if (!Number.isFinite(ms)) return "n/a";
  return `${Math.round((ms ?? 0) / 60_000)}m`;
}

export function SystemOpsSummaryCards({
  health,
  previousHealth,
  dataAgeState
}: {
  health: SystemHealthSnapshot | null;
  previousHealth: SystemHealthSnapshot | null;
  dataAgeState: DataAgeState;
}) {
  const highlights = toActiveHighlights({
    highlights: buildMetricHighlights({
      current: {
        weeklyReportQueueDepth: health?.weeklyReports?.queueDepth ?? null,
        oldestWeeklyReportAgeMs: health?.weeklyReports?.oldestUnprocessedAgeMs ?? null,
        preflightFreshnessStatus: health?.preflightFreshness?.status ?? null,
        reasonCount: health?.reasonCodes?.length ?? 0
      },
      previous: previousHealth
        ? {
            weeklyReportQueueDepth: previousHealth.weeklyReports?.queueDepth ?? null,
            oldestWeeklyReportAgeMs: previousHealth.weeklyReports?.oldestUnprocessedAgeMs ?? null,
            preflightFreshnessStatus: previousHealth.preflightFreshness?.status ?? null,
            reasonCount: previousHealth.reasonCodes?.length ?? 0
          }
        : null,
      dwellMs: DEFAULT_CHANGE_HIGHLIGHT_DWELL_MS
    })
  });
  const changedByKey = new Map(highlights.map((entry) => [entry.key, entry]));

  if (!health) {
    return null;
  }

  const backlog = describeBacklogAgeState({
    queueDepth: health.weeklyReports?.queueDepth,
    oldestAgeState: health.weeklyReports?.oldestUnprocessedAgeState,
    oldestAgeMs: health.weeklyReports?.oldestUnprocessedAgeMs,
    warningThresholdMs: (health.weeklyReports?.staleThresholdHours ?? 0) * 60 * 60 * 1000
  });

  const trust = describePanelTrustState(
    resolvePanelTrustState({
      panelStatus: health.summary?.queues,
      dataAgeState,
      available: Boolean(health.weeklyReports)
    })
  );

  const cards = [
    {
      key: "weeklyReportQueueDepth",
      title: "Weekly report queue depth",
      currentValue: String(health.weeklyReports?.queueDepth ?? "n/a"),
      previousValue: String(previousHealth?.weeklyReports?.queueDepth ?? "n/a")
    },
    {
      key: "oldestWeeklyReportAgeMs",
      title: "Oldest backlog age",
      currentValue: formatAgeMinutes(health.weeklyReports?.oldestUnprocessedAgeMs),
      previousValue: formatAgeMinutes(previousHealth?.weeklyReports?.oldestUnprocessedAgeMs)
    },
    {
      key: "preflightFreshnessStatus",
      title: "Preflight freshness",
      currentValue: health.preflightFreshness?.status ?? "unknown",
      previousValue: previousHealth?.preflightFreshness?.status ?? "unknown"
    },
    {
      key: "reasonCount",
      title: "Active reason count",
      currentValue: String(health.reasonCodes?.length ?? 0),
      previousValue: String(previousHealth?.reasonCodes?.length ?? 0)
    }
  ];

  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
      <header style={{ display: "grid", gap: 4 }}>
        <h2 style={{ margin: 0 }}>Runtime summary semantics</h2>
        <small>Backlog state, trust labels, and changed metrics between refresh cycles.</small>
      </header>

      <section style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 10, display: "grid", gap: 4 }}>
        <strong>Backlog age state: {backlog.state}</strong>
        <small>{backlog.label}</small>
        <small>Why you see this: {backlog.whyYouSeeThis}</small>
        <small>What changes next: {backlog.whatChangesNext}</small>
      </section>

      <section style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 10, display: "grid", gap: 4 }}>
        <strong>Panel trust state: {trust.label}</strong>
        <small>Telemetry trust: {trust.trustworthyLabel}</small>
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(240px,1fr))", gap: 10 }}>
        {cards.map((card) => {
          const highlight = changedByKey.get(card.key);
          return (
            <section
              key={card.key}
              style={{
                border: highlight ? "1px solid #93c5fd" : "1px solid #f3f4f6",
                background: highlight ? "#eff6ff" : "#ffffff",
                borderRadius: 8,
                padding: 10,
                display: "grid",
                gap: 4
              }}
            >
              <strong>{card.title}</strong>
              <small>Current value: {card.currentValue}</small>
              <small>Previous value: {card.previousValue}</small>
              <small>Changed at: {highlight?.changedAt ?? "unchanged"}</small>
              <small>
                {highlight ? `Direction: ${highlight.direction}` : "Direction: unchanged"}
              </small>
              <small>{trust.trustworthyLabel === "trustworthy" ? "Trustworthy" : "Untrustworthy"}</small>
            </section>
          );
        })}
      </div>
    </article>
  );
}

