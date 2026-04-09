"use client";

import type { TimelineEventRecord } from "@/features/observability/api/observability-api";
import { formatTime } from "@/components/system-operations/system-ops-shared";

export type RuntimeTimelineFilter = {
  entityType?: string;
  eventType?: string;
};

export function RuntimeTimelinePanel({
  events,
  newItemIds,
  loading,
  error,
  pollingLabel,
  filter,
  onClearFilter
}: {
  events: TimelineEventRecord[];
  newItemIds: Set<string>;
  loading: boolean;
  error: string | null;
  pollingLabel: string;
  filter: RuntimeTimelineFilter | null;
  onClearFilter: () => void;
}) {
  const filtered = filter
    ? events.filter((row) => {
        if (filter.entityType && row.entityType !== filter.entityType) return false;
        if (filter.eventType && row.eventType !== filter.eventType) return false;
        return true;
      })
    : events;

  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0 }}>Runtime timeline</h2>
        <small>Timeline polling: {pollingLabel}</small>
      </header>

      {filter ? (
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <small>
            Filter: entityType={filter.entityType ?? "*"}, eventType={filter.eventType ?? "*"}
          </small>
          <button type="button" onClick={onClearFilter}>
            Clear filter
          </button>
        </div>
      ) : null}

      {error ? (
        <div style={{ border: "1px solid #fcd34d", borderRadius: 8, background: "#fffbeb", color: "#92400e", padding: 8 }}>
          Timeline refresh degraded: {error}
        </div>
      ) : null}

      {loading && filtered.length === 0 ? <p style={{ margin: 0 }}>Loading timeline…</p> : null}
      {!loading && filtered.length === 0 ? <p style={{ margin: 0 }}>No timeline items yet.</p> : null}

      {filtered.length > 0 ? (
        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>
          {filtered.map((event) => {
            const isNew = newItemIds.has(event.id);
            return (
              <li
                key={`${event.id}:${event.timestamp}`}
                style={{
                  padding: "6px 8px",
                  border: isNew ? "1px solid #93c5fd" : "1px solid transparent",
                  background: isNew ? "#eff6ff" : "transparent",
                  borderRadius: 6
                }}
              >
                <strong>{event.eventType}</strong> · {event.entityType}:{event.entityId} · {formatTime(event.timestamp)} · id:{event.id}
                {isNew ? <em style={{ marginLeft: 8, color: "#1d4ed8" }}>new</em> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </article>
  );
}

