import type { ApiRequest } from "@/lib/api-client";

export type RuntimeService = "api" | "worker" | "scheduler";
export type RuntimeStatus = "online" | "stale" | "unknown";
export type PreflightRunStatus = "passed" | "warn" | "failed";
export type PreflightCheckStatus = "passed" | "warn" | "failed";

export type RuntimeHealthRecord = {
  service: RuntimeService;
  status: RuntimeStatus;
  lastSeenAt: string | null;
  staleAfterMs: number;
};

export type SystemHealthSnapshot = {
  status: "ok" | "degraded";
  service: string;
  dependencies: Record<string, { ok: boolean; observedAt: string; details?: string }>;
  runtimes: Record<RuntimeService, RuntimeHealthRecord>;
  weeklyReports?: {
    status: "ok" | "degraded";
    queueDepth: number;
    waiting: number;
    active: number;
    delayed: number;
    oldestUnprocessedAgeMs: number | null;
    lastScheduledSuccessAt: string | null;
    lastScheduledFailureAt: string | null;
    mostRecentFailureSummary: string | null;
    staleWindowDetected: boolean;
    staleThresholdHours: number;
    details: string;
    observedAt: string;
  };
  timestamp: string;
};

export type PreflightCheckResult = {
  checkKey: string;
  label: string;
  status: PreflightCheckStatus;
  details?: string;
  observedAt: string;
};

export type PreflightRunDetail = {
  runId: string;
  status: PreflightRunStatus;
  startedAt: string | null;
  completedAt: string | null;
  requestId: string | null;
  checks: PreflightCheckResult[];
  evidence: Array<{
    eventId: string;
    eventType: string;
    timestamp: string;
    normalizedPayload?: Record<string, unknown> | null;
  }>;
};

export type PreflightRunHistoryRecord = {
  eventId: string;
  runId: string;
  status: PreflightRunStatus;
  startedAt: string;
  completedAt: string;
  requestId: string | null;
  checksCount: number;
};

export function createSystemOperationsApi(request: ApiRequest) {
  return {
    getHealth() {
      return request<SystemHealthSnapshot>("/system/health");
    },
    runPreflight() {
      return request<PreflightRunDetail>("/system/preflight/run", { method: "POST" });
    },
    getLatestPreflight() {
      return request<PreflightRunDetail | null>("/system/preflight/latest");
    },
    getPreflightHistory(limit = 20) {
      return request<PreflightRunHistoryRecord[]>(`/system/preflight/history?limit=${encodeURIComponent(String(limit))}`);
    },
    getPreflightDetail(runId: string) {
      return request<PreflightRunDetail | null>(`/system/preflight/${encodeURIComponent(runId)}`);
    }
  };
}

