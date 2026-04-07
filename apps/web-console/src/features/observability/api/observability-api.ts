import type { ApiRequest } from "@/lib/api-client";

export type HealthRecord = {
  status?: "ok" | "warning" | "degraded" | "down" | string;
  service?: string;
  checkedAt?: string;
  summary?: {
    dependencies?: string;
    runtime?: string;
    queues?: string;
    operational?: string;
  };
  reasonCodes?: string[];
  reasons?: Array<{
    code: string;
    area: "dependencies" | "runtime" | "queues" | "operational" | string;
    severity: "ok" | "warning" | "degraded" | "down" | string;
    summary: string;
    suggestedAction: string;
  }>;
  checks?: Record<string, unknown>;
  runtime?: {
    api?: { status?: string; alive?: boolean };
    worker?: { status?: string; alive?: boolean; lastHeartbeatAt?: string | null; heartbeatAgeMs?: number | null };
    scheduler?: { status?: string; alive?: boolean; lastHeartbeatAt?: string | null; heartbeatAgeMs?: number | null };
  };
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
      return request<HealthRecord>("/system/health");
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

