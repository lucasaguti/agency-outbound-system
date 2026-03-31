"use client";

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
  const normalized = status?.toLowerCase();
  const down = normalized === "down";
  const degraded = normalized === "degraded";
  const warning = normalized === "warning" || normalized === "warn";
  const ok = normalized === "ok";
  const bg = down ? "#fef2f2" : degraded ? "#fff7ed" : warning ? "#fffbeb" : ok ? "#f0fdf4" : "#f8fafc";
  const border = down ? "#fecaca" : degraded ? "#fdba74" : warning ? "#fcd34d" : ok ? "#86efac" : "#cbd5e1";
  const tone = down ? "#991b1b" : degraded ? "#9a3412" : warning ? "#92400e" : ok ? "#166534" : "#334155";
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

