"use client";

type HealthCheckMap = Record<string, unknown>;

function bool(value: unknown): boolean {
  return typeof value === "boolean" ? value : false;
}

export function HealthStatusBadge({
  status,
  checks,
  compact = false
}: {
  status?: string;
  checks?: HealthCheckMap;
  compact?: boolean;
}) {
  const degraded = status === "degraded";
  const ok = status === "ok";
  const bg = degraded ? "#fff7ed" : ok ? "#f0fdf4" : "#f8fafc";
  const border = degraded ? "#fdba74" : ok ? "#86efac" : "#cbd5e1";
  const tone = degraded ? "#9a3412" : ok ? "#166534" : "#334155";
  const checkRows = checks ? Object.entries(checks) : [];

  return (
    <div style={{ border: `1px solid ${border}`, background: bg, color: tone, borderRadius: 10, padding: compact ? 8 : 10 }}>
      <div style={{ fontWeight: 600 }}>Dependency health: {status ?? "unknown"}</div>
      {!compact && checkRows.length > 0 ? (
        <div style={{ marginTop: 6, display: "flex", gap: 6, flexWrap: "wrap" }}>
          {checkRows.map(([key, value]) => (
            <span key={key} style={{ border: "1px solid #e2e8f0", borderRadius: 999, padding: "2px 8px", background: "#fff" }}>
              {key}: {bool(value) ? "ok" : "degraded"}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

