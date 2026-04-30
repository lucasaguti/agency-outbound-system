"use client";

import type { TimelineEventRecord } from "@/features/observability/api/observability-api";

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown, fallback = "—"): string {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

export function ActionTimeline({
  title,
  events,
  emptyMessage
}: {
  title: string;
  events: TimelineEventRecord[];
  emptyMessage?: string;
}) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
      <h2 style={{ marginTop: 0 }}>{title}</h2>
      {events.length === 0 ? <p>{emptyMessage ?? "No events available."}</p> : null}
      {events.length > 0 ? (
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {events.map((event) => {
            const payload = asObject(event.normalizedPayload);
            return (
              <li key={event.id}>
                {asString(event.timestamp)} · {asString(event.eventType)} · source:{asString(event.eventSource)} · eventId:
                {asString(event.id)}
                {typeof payload.previousStatus === "string" || typeof payload.nextStatus === "string" ? (
                  <span>
                    {" "}
                    · {asString(payload.previousStatus, "n/a")} → {asString(payload.nextStatus, "n/a")}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </article>
  );
}

