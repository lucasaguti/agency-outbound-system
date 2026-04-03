"use client";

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

export function HealthStatusBadge({
  status,
  checks,
  summary,
  reasonCodes,
  compact = false
}: {
  status?: string;
  checks?: HealthCheckMap;
  summary?: { dependencies?: string; runtime?: string; queues?: string; operational?: string };
  reasonCodes?: string[];
  compact?: boolean;
}) {
  const presentation = getStatusPresentation({ status, category: "health" });
  const bg = presentation.tone.bg;
  const border = presentation.tone.border;
  const tone = presentation.tone.fg;
  const checkRows = checks ? Object.entries(checks) : [];
  const summaryRows = summary
    ? Object.entries(summary).filter(([, value]) => typeof value === "string")
    : [];

  return (
    <div style={{ border: `1px solid ${border}`, background: bg, color: tone, borderRadius: 10, padding: compact ? 8 : 10 }}>
      <div style={{ fontWeight: 600 }}>Operational health: {status ?? "unknown"}</div>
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
        <div style={{ marginTop: 6, fontSize: 12 }}>
          Reasons: {reasonCodes.join(", ")}
        </div>
      ) : null}
    </div>
  );
}

