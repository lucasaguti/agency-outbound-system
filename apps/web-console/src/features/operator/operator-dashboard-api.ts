import { createIngestionLlmAssistApi } from "@/features/ingestion-llm-assist/api/ingestion-llm-assist-api";
import { createQualificationApi } from "@/features/qualification/api/qualification-api";
import { createSystemOperationsApi } from "@/features/system-operations/api/system-operations-api";
import { createThreadsApi } from "@/features/threads/api/threads-api";
import { asString } from "@/features/admin/shared/value-utils";
import type { DashboardMetric, DashboardPriorityItem, DashboardQuickAction } from "@/components/dashboard/dashboard-types";
import type { ApiRequest } from "@/lib/api-client";

type OperatorDashboardData = {
  metrics: DashboardMetric[];
  workNow: DashboardPriorityItem[];
  manualReview: DashboardPriorityItem[];
  quickActions: DashboardQuickAction[];
  degraded: string[];
};

export async function loadOperatorDashboard(request: ApiRequest): Promise<OperatorDashboardData> {
  const threadsApi = createThreadsApi(request);
  const qualificationApi = createQualificationApi(request);
  const systemApi = createSystemOperationsApi(request);
  const assistApi = createIngestionLlmAssistApi(request);

  const [queueRes, qualificationRes, exceptionsRes, healthRes] = await Promise.allSettled([
    threadsApi.listQueue(),
    qualificationApi.listReviewQueue(),
    assistApi.listReviewQueue({ limit: 20 }),
    systemApi.getHealth()
  ]);

  const degraded: string[] = [];
  const read = <T>(label: string, result: PromiseSettledResult<T>, fallback: T): T => {
    if (result.status === "fulfilled") return result.value;
    degraded.push(`${label}: ${result.reason instanceof Error ? result.reason.message : "request failed"}`);
    return fallback;
  };

  const queue = read("thread-queue", queueRes, [] as Awaited<ReturnType<ReturnType<typeof createThreadsApi>["listQueue"]>>);
  const qualificationQueue = read(
    "qualification-review-queue",
    qualificationRes,
    [] as Awaited<ReturnType<ReturnType<typeof createQualificationApi>["listReviewQueue"]>>
  );
  const exceptionQueue = read(
    "llm-exception-queue",
    exceptionsRes,
    [] as Awaited<ReturnType<ReturnType<typeof createIngestionLlmAssistApi>["listReviewQueue"]>>
  );
  const health = read("system-health", healthRes, null as Awaited<ReturnType<ReturnType<typeof createSystemOperationsApi>["getHealth"]>> | null);

  const slaRiskCount = queue.filter((item) => item.msRemaining <= 15 * 60_000).length;
  const overdueCount = queue.filter((item) => item.msRemaining <= 0).length;

  const workNow: DashboardPriorityItem[] = queue.slice(0, 6).map((item, index) => ({
    id: item.id ?? `thread-${index}`,
    title: `${asString(item.thread?.campaign?.campaignName, "Campaign")} · ${asString(item.thread?.contact?.email, "Unknown contact")}`,
    subtitle: `Priority ${asString(item.reply?.priorityLevel, "NORMAL")} · SLA ${asString(item.thread?.replySlaStatus, "OPEN")}`,
    status: item.msRemaining <= 0 ? "down" : item.msRemaining <= 15 * 60_000 ? "warn" : "info",
    metric: `${Math.max(0, Math.floor(item.msRemaining / 60_000))}m`,
    href: `/operator/threads/${encodeURIComponent(item.threadId)}`,
    actionLabel: "Open thread",
    dueAt: item.dueAt
  }));

  const manualReview: DashboardPriorityItem[] = [
    {
      id: "qualification-review",
      title: "Qualification review queue",
      subtitle: "Records requiring deterministic review",
      status: qualificationQueue.length > 0 ? "warn" : "ok",
      metric: `${qualificationQueue.length}`,
      href: "/operator/qualification",
      actionLabel: "Open qualification queue"
    },
    {
      id: "llm-exceptions",
      title: "LLM assist exception queue",
      subtitle: "Candidate exceptions awaiting manual decisions",
      status: exceptionQueue.length > 0 ? "warn" : "ok",
      metric: `${exceptionQueue.length}`,
      href: "/operator/ingestion-exceptions",
      actionLabel: "Review exceptions"
    },
    {
      id: "handoffs",
      title: "Handoff workflows",
      subtitle: "Open thread-level handoff logs and outcomes",
      status: "info",
      href: "/operator/reply-sla/queue",
      actionLabel: "Open reply and handoff flow"
    }
  ];

  const metrics: DashboardMetric[] = [
    {
      key: "queue-total",
      label: "My queue",
      value: String(queue.length),
      tone: queue.length > 0 ? "info" : "ok",
      hint: "Reply items currently visible"
    },
    {
      key: "sla-risk",
      label: "SLA at risk",
      value: String(slaRiskCount),
      tone: slaRiskCount > 0 ? "warn" : "ok",
      hint: "Due within 15 minutes"
    },
    {
      key: "overdue",
      label: "Overdue",
      value: String(overdueCount),
      tone: overdueCount > 0 ? "down" : "ok",
      hint: "Past due reply items"
    },
    {
      key: "runtime",
      label: "Runtime",
      value: health?.status ?? "unknown",
      tone: health?.status === "ok" ? "ok" : health?.status === "warning" ? "warn" : "degraded",
      hint: "System health snapshot"
    }
  ];

  const quickActions: DashboardQuickAction[] = [
    { id: "open-sla", label: "Open SLA queue", href: "/operator/reply-sla/queue", tone: "warn" },
    { id: "open-qualification", label: "Open qualification", href: "/operator/qualification" },
    { id: "open-exceptions", label: "Open exceptions", href: "/operator/ingestion-exceptions", tone: "warn" },
    { id: "open-health", label: "Open system ops", href: "/operator/system" }
  ];

  return {
    metrics,
    workNow,
    manualReview,
    quickActions,
    degraded
  };
}

export type { OperatorDashboardData };

