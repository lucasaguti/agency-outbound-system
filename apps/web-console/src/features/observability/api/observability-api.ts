import type { ApiRequest } from "@/lib/api-client";

export type HealthRecord = {
  status?: string;
  service?: string;
  checks?: Record<string, unknown>;
  timestamp?: string;
};

export type TimelineEventRecord = {
  id: string;
  entityType: string;
  entityId: string;
  eventType: string;
  eventSource: string;
  timestamp: string;
  normalizedPayload?: Record<string, unknown> | null;
};

export function createObservabilityApi(request: ApiRequest) {
  return {
    health() {
      return request<HealthRecord>("/health");
    },
    timeline(input: {
      entityType?: string;
      entityId?: string;
      eventType?: string;
      limit?: number;
    }) {
      const query = new URLSearchParams();
      if (input.entityType) query.set("entityType", input.entityType);
      if (input.entityId) query.set("entityId", input.entityId);
      if (input.eventType) query.set("eventType", input.eventType);
      if (typeof input.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<TimelineEventRecord[]>(`/event-ledger/timeline${suffix ? `?${suffix}` : ""}`);
    }
  };
}

