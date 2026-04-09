import type { LiveMode } from "@/lib/observability/polling-policy";
import { formatTime, StatusPill } from "@/components/system-operations/system-ops-shared";
import { describeDataAge } from "@/lib/observability/data-age";

function modeButtonLabel(mode: LiveMode): string {
  if (mode === "off") return "Off";
  if (mode === "10s") return "10s";
  if (mode === "30s") return "30s";
  return "Auto";
}

export function SystemOpsLiveToolbar({
  liveMode,
  onLiveMode,
  running,
  cadenceLabel,
  paused,
  pauseReason,
  refreshState,
  backoffTier,
  lastSuccessAt,
  lastError,
  onManualRefresh,
  policyReason
}: {
  liveMode: LiveMode;
  onLiveMode: (mode: LiveMode) => void;
  running: boolean;
  cadenceLabel: string;
  paused: boolean;
  pauseReason: string | null;
  refreshState: "active" | "paused" | "backoff";
  backoffTier: 0 | 1 | 2;
  lastSuccessAt: string | null;
  lastError: string | null;
  onManualRefresh: () => Promise<void>;
  policyReason: string;
}) {
  const headerAge = describeDataAge({
    timestamp: lastSuccessAt,
    expectedIntervalMs: paused ? null : cadenceLabel === "10s" ? 10_000 : cadenceLabel === "30s" ? 30_000 : cadenceLabel === "60s" ? 60_000 : null
  });

  return (
    <article
      style={{
        border: "1px solid #e5e7eb",
        borderRadius: 10,
        padding: 12,
        display: "grid",
        gap: 8,
        background: "#fcfcfd"
      }}
    >
      <header style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <strong>Live updates</strong>
          <StatusPill label="state" status={paused ? "paused" : refreshState} />
          <StatusPill label="cadence" status={cadenceLabel} />
          {backoffTier > 0 ? <StatusPill label="backoff" status={`tier-${backoffTier}`} /> : null}
        </div>
        <button type="button" onClick={() => void onManualRefresh()} disabled={running}>
          {running ? "Refreshing…" : "Refresh now"}
        </button>
      </header>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {(["auto", "off", "30s", "10s"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => onLiveMode(mode)}
            style={{
              border: liveMode === mode ? "1px solid #2563eb" : "1px solid #d1d5db",
              borderRadius: 999,
              padding: "4px 10px",
              background: liveMode === mode ? "#eff6ff" : "#fff",
              color: liveMode === mode ? "#1d4ed8" : "#374151",
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            {modeButtonLabel(mode)}
          </button>
        ))}
      </div>

      <small>
        Last updated: {formatTime(lastSuccessAt)} · Data age: {headerAge.ageLabel} · Policy: {policyReason}
      </small>
      {pauseReason ? <small style={{ color: "#92400e" }}>Paused: {pauseReason}</small> : null}
      {lastError ? <small style={{ color: "#991b1b" }}>Latest refresh error: {lastError}</small> : null}
    </article>
  );
}

