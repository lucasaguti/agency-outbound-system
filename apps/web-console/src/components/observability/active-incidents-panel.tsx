"use client";

import type { PreflightRunDetail, SystemHealthSnapshot } from "@/features/system-operations/api/system-operations-api";
import { buildReasonActions, resolveReasonRoute } from "@/lib/observability/reason-code-routing";

function severityTone(severity: string): { border: string; bg: string; fg: string } {
  if (severity === "down") return { border: "#fecaca", bg: "#fef2f2", fg: "#991b1b" };
  if (severity === "degraded") return { border: "#fdba74", bg: "#fff7ed", fg: "#9a3412" };
  if (severity === "warning") return { border: "#fcd34d", bg: "#fffbeb", fg: "#92400e" };
  return { border: "#e5e7eb", bg: "#ffffff", fg: "#111827" };
}

export function ActiveIncidentsPanel({
  health,
  latestPreflight,
  onOpenTimelineFilter,
  onOpenRelatedPanel
}: {
  health: SystemHealthSnapshot | null;
  latestPreflight: PreflightRunDetail | null;
  onOpenTimelineFilter: (filter: { entityType?: string; eventType?: string } | null) => void;
  onOpenRelatedPanel: (anchor: string) => void;
}) {
  const reasons = (health?.reasons ?? []).filter((reason) => reason.severity === "degraded" || reason.severity === "down");
  if (reasons.length === 0) {
    return null;
  }

  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
      <h2 style={{ margin: 0 }}>Active incidents</h2>
      <small>Current degraded/down reasons are pinned here so they are not buried under healthy panels.</small>

      <div style={{ display: "grid", gap: 8 }}>
        {reasons.map((reason) => {
          const tone = severityTone(reason.severity);
          const route = resolveReasonRoute(reason.code);
          const actions = buildReasonActions({ reasonCode: reason.code, health, latestPreflight });
          const openPanel = actions.find((action) => action.kind === "open_related_panel");
          const openTimeline = actions.find((action) => action.kind === "open_timeline_filtered");
          const openPreflight = actions.find((action) => action.kind === "open_latest_preflight");

          return (
            <section
              key={reason.code}
              style={{
                border: `1px solid ${tone.border}`,
                background: tone.bg,
                color: tone.fg,
                borderRadius: 8,
                padding: 10,
                display: "grid",
                gap: 6
              }}
            >
              <strong>
                {reason.code} · {reason.severity}
              </strong>
              <small>Affected panel/domain: {reason.area}</small>
              <small>Summary: {reason.summary}</small>
              <small>Why you see this: {route.summary}</small>
              <small>What changes next: {reason.suggestedAction}</small>
              <small>First seen / most recent update: current runtime snapshot</small>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => {
                    if (openPanel?.panelAnchor) onOpenRelatedPanel(openPanel.panelAnchor);
                  }}
                >
                  Open related panel
                </button>
                <button
                  type="button"
                  disabled={Boolean(openTimeline?.disabled)}
                  title={openTimeline?.disabledReason}
                  onClick={() => onOpenTimelineFilter(openTimeline?.timelineFilter ?? null)}
                >
                  Open timeline
                </button>
                <button
                  type="button"
                  disabled={Boolean(openPreflight?.disabled)}
                  title={openPreflight?.disabledReason}
                  onClick={() => onOpenRelatedPanel("#preflight-execution")}
                >
                  Open preflight
                </button>
              </div>
            </section>
          );
        })}
      </div>
    </article>
  );
}

