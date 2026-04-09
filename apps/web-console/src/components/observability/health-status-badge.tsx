"use client";

import { useState } from "react";
import { getStatusPresentation } from "@/components/status/status-presentation";

type HealthCheckMap = Record<string, unknown>;

function bool(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    if (typeof record.ok === "boolean") {
      return record.ok;
    }
  }
  return false;
}

function explainStatus(status: string | undefined): { whyYouSeeThis: string; whatChangesNext: string } {
  if (status === "ok") {
    return {
      whyYouSeeThis: "All top-level health dimensions currently report healthy/current posture.",
      whatChangesNext: "This changes when any dependency, runtime, queue, or operational guardrail degrades."
    };
  }
  if (status === "warning") {
    return {
      whyYouSeeThis: "At least one health dimension reports warning severity and requires operator attention.",
      whatChangesNext: "This clears when warning reason codes resolve or downgrade paths are acknowledged."
    };
  }
  if (status === "degraded") {
    return {
      whyYouSeeThis: "One or more runtime dimensions are degraded and should be treated as active incidents.",
      whatChangesNext: "This clears after affected dependencies/services recover and fresh telemetry confirms recovery."
    };
  }
  if (status === "down") {
    return {
      whyYouSeeThis: "Critical runtime controls are down or policy-violating, so trust is reduced immediately.",
      whatChangesNext: "This clears only after hard-failure reasons are removed and a fresh healthy snapshot is observed."
    };
  }
  return {
    whyYouSeeThis: "Health status is stale-unavailable or unknown, so telemetry trust cannot be assumed.",
    whatChangesNext: "A successful refresh with structured health payload restores trusted status semantics."
  };
}

export function HealthStatusBadge({
  status,
  checks,
  summary,
  reasonCodes,
  reasons,
  compact = false
}: {
  status?: string;
  checks?: HealthCheckMap;
  summary?: { dependencies?: string; runtime?: string; queues?: string; operational?: string };
  reasonCodes?: string[];
  reasons?: Array<{
    code: string;
    area: string;
    severity: string;
    summary: string;
    suggestedAction: string;
  }>;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const presentation = getStatusPresentation({ status, category: "health" });
  const bg = presentation.tone.bg;
  const border = presentation.tone.border;
  const tone = presentation.tone.fg;
  const checkRows = checks ? Object.entries(checks) : [];
  const summaryRows = summary
    ? Object.entries(summary).filter(([, value]) => typeof value === "string")
    : [];
  const hasReasons = (reasonCodes?.length ?? 0) > 0;
  const statusCopy = explainStatus(status);

  return (
    <div style={{ border: `1px solid ${border}`, background: bg, color: tone, borderRadius: 10, padding: compact ? 8 : 10 }}>
      <div style={{ fontWeight: 600 }}>Operational health: {status ?? "unknown"}</div>
      {!compact ? (
        <div style={{ marginTop: 6, display: "grid", gap: 2, fontSize: 12 }}>
          <small>Why you see this: {statusCopy.whyYouSeeThis}</small>
          <small>What changes next: {statusCopy.whatChangesNext}</small>
        </div>
      ) : null}
      {compact && hasReasons ? (
        <div style={{ marginTop: 6 }}>
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            style={{
              border: "1px solid #e2e8f0",
              background: "#ffffff",
              borderRadius: 8,
              padding: "4px 8px",
              fontSize: 12,
              cursor: "pointer"
            }}
          >
            {expanded ? "Hide reasons" : `View reasons (${reasonCodes?.length ?? 0})`}
          </button>
        </div>
      ) : null}
      {compact && expanded ? (
        <div style={{ marginTop: 6, display: "grid", gap: 6, fontSize: 12 }}>
          {reasons && reasons.length > 0
            ? reasons.map((reason) => (
                <div key={reason.code} style={{ border: "1px solid #e2e8f0", borderRadius: 8, padding: 8, background: "#fff" }}>
                  <div style={{ fontWeight: 600 }}>
                    {reason.code} · {reason.severity}
                  </div>
                  <div>{reason.summary}</div>
                  <div style={{ opacity: 0.85 }}>Action: {reason.suggestedAction}</div>
                </div>
              ))
            : reasonCodes?.map((code) => (
                <div key={code} style={{ border: "1px solid #e2e8f0", borderRadius: 8, padding: 8, background: "#fff" }}>
                  {code}
                </div>
              ))}
        </div>
      ) : null}
      {!compact && summaryRows.length > 0 ? (
        <div style={{ marginTop: 6, display: "flex", gap: 6, flexWrap: "wrap" }}>
          {summaryRows.map(([key, value]) => (
            <span key={key} style={{ border: "1px solid #e2e8f0", borderRadius: 999, padding: "2px 8px", background: "#fff" }}>
              {key}: {value}
            </span>
          ))}
        </div>
      ) : null}
      {!compact && checkRows.length > 0 ? (
        <div style={{ marginTop: 6, display: "flex", gap: 6, flexWrap: "wrap" }}>
          {checkRows.map(([key, value]) => (
            <span key={key} style={{ border: "1px solid #e2e8f0", borderRadius: 999, padding: "2px 8px", background: "#fff" }}>
              {key}: {bool(value) ? "ok" : "degraded"}
            </span>
          ))}
        </div>
      ) : null}
      {!compact && reasonCodes && reasonCodes.length > 0 ? (
        <div style={{ marginTop: 6, fontSize: 12, display: "grid", gap: 6 }}>
          <div>Reasons: {reasonCodes.join(", ")}</div>
          {reasons && reasons.length > 0 ? (
            <div style={{ display: "grid", gap: 6 }}>
              {reasons.map((reason) => (
                <div key={reason.code} style={{ border: "1px solid #e2e8f0", borderRadius: 8, padding: 8, background: "#fff" }}>
                  <div style={{ fontWeight: 600 }}>
                    {reason.code} · {reason.severity}
                  </div>
                  <div>{reason.summary}</div>
                  <div style={{ opacity: 0.85 }}>Action: {reason.suggestedAction}</div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

