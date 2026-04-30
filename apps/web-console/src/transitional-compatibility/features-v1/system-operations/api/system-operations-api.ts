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

export type OperationalReason = {
  code: string;
  area: "dependencies" | "runtime" | "queues" | "operational" | string;
  severity: "ok" | "warning" | "degraded" | "down" | string;
  summary: string;
  suggestedAction: string;
};

export type SystemHealthSnapshot = {
  status: "ok" | "warning" | "degraded" | "down";
  service: string;
  checkedAt?: string;
  summary?: {
    dependencies: "ok" | "warning" | "degraded" | "down";
    runtime: "ok" | "warning" | "degraded" | "down";
    queues: "ok" | "warning" | "degraded" | "down";
    operational: "ok" | "warning" | "degraded" | "down";
  };
  reasonCodes?: string[];
  reasons?: OperationalReason[];
  operational?: {
    status: "ok" | "warning" | "degraded" | "down";
    llmModePolicy?: {
      assist?: {
        mode: "mock" | "live" | "disabled";
        allowedModes: Array<"mock" | "live" | "disabled">;
        wiringReady: boolean;
        policyCompliant: boolean;
        productionLiveCompliant: boolean;
        liveRequired: boolean;
      };
      composition?: {
        mode: "mock" | "live" | "disabled";
        allowedModes: Array<"mock" | "live" | "disabled">;
        wiringReady: boolean;
        policyCompliant: boolean;
        productionLiveCompliant: boolean;
        liveRequired: boolean;
      };
    };
  };
  llmControlPlane?: {
    mode: string | null;
    allowedModes: Array<"mock" | "live" | "disabled">;
    wiringReady: boolean;
    policyCompliant: boolean;
    productionLiveCompliant: boolean;
    liveRequired: boolean;
  };
  dependencies: Record<string, { ok: boolean; observedAt: string; details?: string }>;
  queues?: {
    status: "ok" | "warning" | "degraded" | "down" | string;
    llmAssistQueueDepth?: number;
    llmRetryableBacklog?: number;
    weeklyReportQueueDepth?: number;
    oldestWeeklyReportJobAgeMs?: number | null;
    oldestWeeklyReportJobAgeState?: "none" | "active" | "stale" | "unavailable" | string;
    stuckQueueWarnings?: string[];
  };
  preflightFreshness?: {
    status: "ok" | "warn" | string;
    stale: boolean;
    thresholdHours: number;
    latestCompletedAt: string | null;
    latestRunId: string | null;
    details: string;
  };
  runtimes: Record<RuntimeService, RuntimeHealthRecord>;
  weeklyReports?: {
    status: "ok" | "degraded";
    queueDepth: number;
    waiting: number;
    active: number;
    delayed: number;
    oldestUnprocessedAgeMs: number | null;
    oldestUnprocessedAgeState?: "none" | "active" | "stale" | "unavailable" | string;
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
  executedByUserId?: string | null;
  executedByEmail?: string | null;
  executedByRole?: string | null;
  principalType?: string | null;
  requestedFromSurface?: "admin" | "operator" | "unknown" | string;
  warningCount?: number;
  failureCount?: number;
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
  executedByUserId?: string | null;
  executedByEmail?: string | null;
  executedByRole?: string | null;
  principalType?: string | null;
  requestedFromSurface?: "admin" | "operator" | "unknown" | string;
  warningCount?: number;
  failureCount?: number;
  requestId: string | null;
  checksCount: number;
};

export type PreflightFreshness = {
  status: "ok" | "warn";
  stale: boolean;
  baselineFreshness?: { status: "ok" | "warn"; stale: boolean };
  guardrailFreshness?: { status: "ok" | "warn"; stale: boolean };
  thresholdHours: number;
  latestCompletedAt: string | null;
  latestRunId: string | null;
  details: string;
};

export function createSystemOperationsApi(request: ApiRequest) {
  return {
    getHealth() {
      return request<SystemHealthSnapshot>("/system/health");
    },
    getLatestPreflight() {
      return request<PreflightRunDetail | null>("/system/preflight/latest");
    },
    getPreflightFreshness() {
      return request<PreflightFreshness>("/system/preflight/freshness");
    },
    getPreflightHistory(limit = 20) {
      return request<PreflightRunHistoryRecord[]>(`/system/preflight/history?limit=${encodeURIComponent(String(limit))}`);
    },
    getPreflightDetail(runId: string) {
      return request<PreflightRunDetail | null>(`/system/preflight/${encodeURIComponent(runId)}`);
    }
  };
}

