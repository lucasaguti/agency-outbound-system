import type { TimelineEventRecord } from "@/features/observability/api/observability-api";

export type TimelinePollingState = {
  rows: TimelineEventRecord[];
  seenKeys: Set<string>;
  newestTimestamp: string | null;
  newestId: string | null;
};

export type TimelinePollingMergeResult = {
  rows: TimelineEventRecord[];
  seenKeys: Set<string>;
  newestTimestamp: string | null;
  newestId: string | null;
  newItemIds: string[];
};

export const SYSTEM_OPS_TIMELINE_POLL_INTERVAL_MS = 15_000;
export const SYSTEM_OPS_TIMELINE_LIMIT = 40;

function eventKey(row: TimelineEventRecord): string {
  return `${row.id}:${row.timestamp}`;
}

function toTime(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function sortTimelineDesc(rows: TimelineEventRecord[]): TimelineEventRecord[] {
  return [...rows].sort((a, b) => {
    const t = toTime(b.timestamp) - toTime(a.timestamp);
    if (t !== 0) return t;
    return String(b.id).localeCompare(String(a.id));
  });
}

export function buildTimelinePollingState(rows: TimelineEventRecord[]): TimelinePollingState {
  const sorted = sortTimelineDesc(rows);
  const seenKeys = new Set(sorted.map((row) => eventKey(row)));
  return {
    rows: sorted,
    seenKeys,
    newestTimestamp: sorted[0]?.timestamp ?? null,
    newestId: sorted[0]?.id ?? null
  };
}

export function mergeTimelinePollingRows(
  previous: TimelinePollingState,
  incoming: TimelineEventRecord[],
  maxRows = SYSTEM_OPS_TIMELINE_LIMIT
): TimelinePollingMergeResult {
  const merged = [...previous.rows];
  const seenKeys = new Set(previous.seenKeys);
  const newItemIds: string[] = [];

  for (const row of incoming) {
    const key = eventKey(row);
    if (seenKeys.has(key)) {
      continue;
    }
    seenKeys.add(key);
    merged.push(row);
    newItemIds.push(row.id);
  }

  const sorted = sortTimelineDesc(merged).slice(0, Math.max(1, maxRows));
  const normalizedSeen = new Set(sorted.map((row) => eventKey(row)));

  return {
    rows: sorted,
    seenKeys: normalizedSeen,
    newestTimestamp: sorted[0]?.timestamp ?? null,
    newestId: sorted[0]?.id ?? null,
    newItemIds
  };
}

