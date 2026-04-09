export const DEFAULT_CHANGE_HIGHLIGHT_DWELL_MS = 30_000;

export type ChangeDirection = "increased" | "decreased" | "changed" | "added" | "cleared";

export type HighlightedMetric = {
  key: string;
  currentValue: string | number | null;
  previousValue: string | number | null;
  changedAt: string;
  expiresAt: string;
  direction: ChangeDirection;
};

type Primitive = string | number | boolean | null | undefined;

function toComparable(value: Primitive): string | number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") return value;
  if (typeof value === "boolean") return value ? "true" : "false";
  return null;
}

function inferDirection(previousValue: string | number | null, currentValue: string | number | null): ChangeDirection {
  if (previousValue === null && currentValue !== null) return "added";
  if (previousValue !== null && currentValue === null) return "cleared";
  if (typeof previousValue === "number" && typeof currentValue === "number") {
    if (currentValue > previousValue) return "increased";
    if (currentValue < previousValue) return "decreased";
  }
  return "changed";
}

export function buildMetricHighlights(input: {
  current: Record<string, Primitive>;
  previous: Record<string, Primitive> | null;
  nowIso?: string;
  dwellMs?: number;
}): HighlightedMetric[] {
  if (!input.previous) return [];

  const nowIso = input.nowIso ?? new Date().toISOString();
  const nowMs = Date.parse(nowIso);
  const dwellMs = Number.isFinite(input.dwellMs) ? Math.max(0, input.dwellMs ?? DEFAULT_CHANGE_HIGHLIGHT_DWELL_MS) : DEFAULT_CHANGE_HIGHLIGHT_DWELL_MS;
  const expiresAt = new Date(nowMs + dwellMs).toISOString();

  const keys = new Set([...Object.keys(input.previous), ...Object.keys(input.current)]);
  const highlights: HighlightedMetric[] = [];

  for (const key of keys) {
    const previousValue = toComparable(input.previous[key]);
    const currentValue = toComparable(input.current[key]);
    if (previousValue === currentValue) {
      continue;
    }

    highlights.push({
      key,
      previousValue,
      currentValue,
      changedAt: nowIso,
      expiresAt,
      direction: inferDirection(previousValue, currentValue)
    });
  }

  return highlights;
}

export function toActiveHighlights(input: {
  highlights: HighlightedMetric[];
  nowIso?: string;
}): HighlightedMetric[] {
  const nowMs = Date.parse(input.nowIso ?? new Date().toISOString());
  return input.highlights.filter((entry) => {
    const expiresAt = Date.parse(entry.expiresAt);
    return Number.isFinite(expiresAt) && expiresAt > nowMs;
  });
}

