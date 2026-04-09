export type DataAgeState = "fresh" | "aging" | "stale";

export function ageMsFrom(timestamp: string | null | undefined, nowMs = Date.now()): number | null {
  if (!timestamp) return null;
  const parsed = Date.parse(timestamp);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(0, nowMs - parsed);
}

export function formatAge(ms: number | null): string {
  if (ms === null) return "unknown";
  if (ms < 1000) return "just now";
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  const remSeconds = seconds % 60;
  if (minutes < 60) {
    return remSeconds === 0 ? `${minutes}m ago` : `${minutes}m ${remSeconds}s ago`;
  }
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  return remMinutes === 0 ? `${hours}h ago` : `${hours}h ${remMinutes}m ago`;
}

export function classifyDataAge(ageMs: number | null, expectedIntervalMs: number | null): DataAgeState {
  if (ageMs === null) return "stale";
  if (!expectedIntervalMs || expectedIntervalMs <= 0) return "aging";
  const staleAfter = expectedIntervalMs * 3;
  const agingAfter = Math.round(expectedIntervalMs * 1.5);
  if (ageMs >= staleAfter) return "stale";
  if (ageMs >= agingAfter) return "aging";
  return "fresh";
}

export function describeDataAge(input: { timestamp: string | null | undefined; expectedIntervalMs: number | null; nowMs?: number }): {
  ageMs: number | null;
  ageLabel: string;
  state: DataAgeState;
} {
  const ageMs = ageMsFrom(input.timestamp, input.nowMs);
  return {
    ageMs,
    ageLabel: formatAge(ageMs),
    state: classifyDataAge(ageMs, input.expectedIntervalMs)
  };
}

