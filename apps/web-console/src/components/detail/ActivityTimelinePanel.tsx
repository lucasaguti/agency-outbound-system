"use client";

import type { TimelineEventRecord } from "@/features/observability/api/observability-api";
import { ActionTimeline } from "@/components/observability/action-timeline";

export function ActivityTimelinePanel({
  title,
  events,
  emptyMessage
}: {
  title: string;
  events: TimelineEventRecord[];
  emptyMessage: string;
}) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#ffffff" }}>
      <ActionTimeline title={title} events={events} emptyMessage={emptyMessage} />
    </article>
  );
}

