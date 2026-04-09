import type { DataAgeState } from "@/lib/observability/data-age";

export type BacklogAgeSemanticState = "none" | "active" | "stale-unavailable";

export type PanelTrustState =
  | "healthy-current"
  | "degraded-current"
  | "healthy-stale-unavailable"
  | "degraded-stale-unavailable"
  | "unavailable";

type RawBacklogState = "none" | "active" | "stale" | "unavailable" | string | null | undefined;

export function resolveBacklogAgeState(input: {
  queueDepth: number | null | undefined;
  oldestAgeState: RawBacklogState;
}): BacklogAgeSemanticState {
  const queueDepth = Math.max(0, Number(input.queueDepth ?? 0));
  if (input.oldestAgeState === "stale" || input.oldestAgeState === "unavailable") {
    return "stale-unavailable";
  }
  if (queueDepth <= 0) {
    return "none";
  }
  if (input.oldestAgeState === "active") {
    return "active";
  }
  return "stale-unavailable";
}

export function describeBacklogAgeState(input: {
  queueDepth: number | null | undefined;
  oldestAgeState: RawBacklogState;
  oldestAgeMs: number | null | undefined;
  warningThresholdMs?: number;
}): {
  state: BacklogAgeSemanticState;
  severity: "neutral" | "warning" | "degraded";
  label: string;
  whyYouSeeThis: string;
  whatChangesNext: string;
  trustworthy: boolean;
} {
  const state = resolveBacklogAgeState({
    queueDepth: input.queueDepth,
    oldestAgeState: input.oldestAgeState
  });

  if (state === "none") {
    return {
      state,
      severity: "neutral",
      label: "No backlog",
      trustworthy: true,
      whyYouSeeThis: "No weekly-report backlog is currently queued.",
      whatChangesNext: "This state changes when queue depth becomes greater than zero."
    };
  }

  if (state === "stale-unavailable") {
    return {
      state,
      severity: "warning",
      label: "Backlog telemetry not trustworthy now",
      trustworthy: false,
      whyYouSeeThis: "Backlog telemetry source is stale-unavailable, so age cannot be trusted.",
      whatChangesNext: "A fresh runtime snapshot will restore trusted backlog age semantics."
    };
  }

  const thresholdMs = Number.isFinite(input.warningThresholdMs) ? Math.max(0, input.warningThresholdMs ?? 0) : 0;
  const ageMs = Number.isFinite(input.oldestAgeMs) ? Math.max(0, input.oldestAgeMs ?? 0) : null;
  const ageMinutes = ageMs === null ? null : Math.round(ageMs / 60_000);
  const thresholdMinutes = thresholdMs > 0 ? Math.round(thresholdMs / 60_000) : null;
  const aboveThreshold = Boolean(ageMs !== null && thresholdMs > 0 && ageMs >= thresholdMs);

  return {
    state,
    severity: aboveThreshold ? "degraded" : "warning",
    trustworthy: true,
    label:
      ageMinutes === null
        ? "Backlog active"
        : thresholdMinutes
          ? `Backlog age is ${ageMinutes}m${aboveThreshold ? " and above warning threshold" : ""} (threshold ${thresholdMinutes}m)`
          : `Backlog age is ${ageMinutes}m`,
    whyYouSeeThis: "Backlog exists and runtime telemetry is current enough to trust backlog age.",
    whatChangesNext: "This clears when backlog drains to zero, or downgrades to stale-unavailable if telemetry becomes stale."
  };
}

export function resolvePanelTrustState(input: {
  panelStatus: "ok" | "warning" | "degraded" | "down" | string | null | undefined;
  dataAgeState: DataAgeState;
  available?: boolean;
}): PanelTrustState {
  if (input.available === false) {
    return "unavailable";
  }

  const healthy = input.panelStatus === "ok";
  const staleUnavailable = input.dataAgeState === "stale";

  if (healthy && !staleUnavailable) return "healthy-current";
  if (!healthy && !staleUnavailable) return "degraded-current";
  if (healthy && staleUnavailable) return "healthy-stale-unavailable";
  if (!healthy && staleUnavailable) return "degraded-stale-unavailable";
  return "unavailable";
}

export function describePanelTrustState(state: PanelTrustState): {
  label: string;
  trustworthyLabel: "trustworthy" | "untrustworthy";
} {
  if (state === "healthy-current") {
    return { label: "Healthy and current", trustworthyLabel: "trustworthy" };
  }
  if (state === "degraded-current") {
    return { label: "Degraded but current", trustworthyLabel: "trustworthy" };
  }
  if (state === "healthy-stale-unavailable") {
    return { label: "Healthy but stale-unavailable", trustworthyLabel: "untrustworthy" };
  }
  if (state === "degraded-stale-unavailable") {
    return { label: "Degraded and stale-unavailable", trustworthyLabel: "untrustworthy" };
  }
  return { label: "Unavailable", trustworthyLabel: "untrustworthy" };
}

