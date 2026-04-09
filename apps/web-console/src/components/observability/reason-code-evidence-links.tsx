"use client";

import type { PreflightRunDetail, SystemHealthSnapshot } from "@/features/system-operations/api/system-operations-api";
import { buildReasonActions, type ReasonAction } from "@/lib/observability/reason-code-routing";

function copyText(value: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(value);
  }
}

export function ReasonCodeEvidenceLinks({
  reasonCodes,
  health,
  latestPreflight,
  onOpenTimelineFilter,
  onOpenRelatedPanel
}: {
  reasonCodes: string[];
  health: SystemHealthSnapshot | null;
  latestPreflight: PreflightRunDetail | null;
  onOpenTimelineFilter: (filter: { entityType?: string; eventType?: string } | null) => void;
  onOpenRelatedPanel: (anchor: string) => void;
}) {
  if (reasonCodes.length === 0) {
    return null;
  }

  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
      <h2 style={{ margin: 0 }}>Reason-code traceability</h2>
      <small>Every warning/degraded reason includes proof actions and copyable references.</small>

      <div style={{ display: "grid", gap: 8 }}>
        {reasonCodes.map((reasonCode) => {
          const actions = buildReasonActions({ reasonCode, health, latestPreflight });
          return (
            <section key={reasonCode} style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 10, display: "grid", gap: 6 }}>
              <strong>{reasonCode}</strong>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {actions.map((action, index) => (
                  <ActionButton
                    key={`${reasonCode}:${action.kind}:${index}`}
                    action={action}
                    reasonCode={reasonCode}
                    latestPreflight={latestPreflight}
                    onOpenTimelineFilter={onOpenTimelineFilter}
                    onOpenRelatedPanel={onOpenRelatedPanel}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </article>
  );
}

function ActionButton({
  action,
  reasonCode,
  latestPreflight,
  onOpenTimelineFilter,
  onOpenRelatedPanel
}: {
  action: ReasonAction;
  reasonCode: string;
  latestPreflight: PreflightRunDetail | null;
  onOpenTimelineFilter: (filter: { entityType?: string; eventType?: string } | null) => void;
  onOpenRelatedPanel: (anchor: string) => void;
}) {
  const disabled = Boolean(action.disabled);

  const onClick = () => {
    if (disabled) {
      return;
    }
    if (action.kind === "open_timeline_filtered") {
      onOpenTimelineFilter(action.timelineFilter ?? null);
      return;
    }
    if (action.kind === "open_related_panel") {
      if (action.panelAnchor) {
        onOpenRelatedPanel(action.panelAnchor);
      }
      return;
    }
    if (action.kind === "open_latest_preflight") {
      onOpenRelatedPanel("#preflight-execution");
      return;
    }
    if (action.kind === "copy_evidence_ids") {
      const ids = (latestPreflight?.evidence ?? []).map((entry) => entry.eventId).filter(Boolean);
      copyText(ids.join(","));
      return;
    }
    if (action.kind === "copy_reason_code") {
      copyText(reasonCode);
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={action.disabledReason ?? action.label}
      style={{
        border: "1px solid #d1d5db",
        borderRadius: 999,
        padding: "4px 10px",
        background: disabled ? "#f9fafb" : "#ffffff",
        color: disabled ? "#9ca3af" : "#111827",
        cursor: disabled ? "not-allowed" : "pointer"
      }}
    >
      {action.label}
    </button>
  );
}

