export type LiveMode = "auto" | "off" | "30s" | "10s";

export type PollingRefreshState = "active" | "paused" | "backoff";

export type PollingPolicyInput = {
  liveMode: LiveMode;
  visibilityState: DocumentVisibilityState | "unknown";
  onSystemRoute: boolean;
  consecutiveFailures: number;
  healthStatus: string | null;
  latestPreflightStatus: string | null;
};

export type PollingPolicyResolution = {
  paused: boolean;
  pauseReason: string | null;
  intervalMs: number | null;
  cadenceLabel: string;
  refreshState: PollingRefreshState;
  backoffTier: 0 | 1 | 2;
  policyReason: string;
};

const FAST_INTERVAL_MS = 10_000;
const SLOW_INTERVAL_MS = 30_000;
const BACKOFF_INTERVAL_MS = 60_000;

function isPreflightTerminal(status: string | null): boolean {
  const normalized = String(status ?? "").toLowerCase();
  return normalized === "passed" || normalized === "warn" || normalized === "failed";
}

function isHealthDegraded(status: string | null): boolean {
  const normalized = String(status ?? "").toLowerCase();
  return normalized === "warning" || normalized === "degraded" || normalized === "down";
}

function intervalLabel(intervalMs: number | null): string {
  if (intervalMs === null) return "paused";
  if (intervalMs === FAST_INTERVAL_MS) return "10s";
  if (intervalMs === SLOW_INTERVAL_MS) return "30s";
  if (intervalMs === BACKOFF_INTERVAL_MS) return "60s";
  return `${Math.round(intervalMs / 1000)}s`;
}

export function resolveSystemOpsPollingPolicy(input: PollingPolicyInput): PollingPolicyResolution {
  if (input.liveMode === "off") {
    return {
      paused: true,
      pauseReason: "Live mode is Off",
      intervalMs: null,
      cadenceLabel: "off",
      refreshState: "paused",
      backoffTier: 0,
      policyReason: "live_mode_off"
    };
  }

  if (input.visibilityState !== "visible") {
    return {
      paused: true,
      pauseReason: "Paused while tab is hidden",
      intervalMs: null,
      cadenceLabel: "paused",
      refreshState: "paused",
      backoffTier: 0,
      policyReason: "document_hidden"
    };
  }

  if (!input.onSystemRoute) {
    return {
      paused: true,
      pauseReason: "Paused after leaving system route",
      intervalMs: null,
      cadenceLabel: "paused",
      refreshState: "paused",
      backoffTier: 0,
      policyReason: "route_mismatch"
    };
  }

  const preflightInProgress = input.latestPreflightStatus ? !isPreflightTerminal(input.latestPreflightStatus) : false;
  const degraded = isHealthDegraded(input.healthStatus);
  const autoFast = preflightInProgress || degraded;

  const baseIntervalMs =
    input.liveMode === "10s" ? FAST_INTERVAL_MS : input.liveMode === "30s" ? SLOW_INTERVAL_MS : autoFast ? FAST_INTERVAL_MS : SLOW_INTERVAL_MS;

  const failureCount = Math.max(0, input.consecutiveFailures);
  const backoffTier: 0 | 1 | 2 = failureCount >= 3 ? 2 : failureCount >= 2 ? 1 : 0;

  const intervalMs = backoffTier === 2 ? Math.max(baseIntervalMs, BACKOFF_INTERVAL_MS) : backoffTier === 1 ? Math.max(baseIntervalMs, SLOW_INTERVAL_MS) : baseIntervalMs;

  return {
    paused: false,
    pauseReason: null,
    intervalMs,
    cadenceLabel: intervalLabel(intervalMs),
    refreshState: backoffTier > 0 ? "backoff" : "active",
    backoffTier,
    policyReason:
      backoffTier > 0
        ? `failure_backoff_tier_${backoffTier}`
        : input.liveMode === "auto"
          ? autoFast
            ? "auto_fast_incident_or_active_preflight"
            : "auto_slow_stable"
          : `manual_${input.liveMode}`
  };
}

