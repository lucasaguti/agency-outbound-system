import { createClientsApi } from "@/features/admin/clients/api/clients-api";
import { createCampaignsApi } from "@/features/campaigns/api/campaigns-api";
import { createIngestionLlmAssistApi } from "@/features/ingestion-llm-assist/api/ingestion-llm-assist-api";
import { createObservabilityApi } from "@/features/observability/api/observability-api";
import { createSequenceEnrollmentsApi } from "@/features/sequence-enrollments/api/sequence-enrollments-api";
import { createSystemOperationsApi } from "@/features/system-operations/api/system-operations-api";
import { asObject, asString } from "@/features/admin/shared/value-utils";
import type { ApiRequest } from "@/lib/api-client";
import type { DashboardChangeItem, DashboardMetric, DashboardPriorityItem, DashboardQuickAction } from "@/components/dashboard/dashboard-types";

type AdminDashboardData = {
  metrics: DashboardMetric[];
  blockers: DashboardPriorityItem[];
  attentionItems: DashboardPriorityItem[];
  recentChanges: DashboardChangeItem[];
  quickActions: DashboardQuickAction[];
  degraded: string[];
};

export async function loadAdminDashboard(request: ApiRequest): Promise<AdminDashboardData> {
  const clientsApi = createClientsApi(request);
  const campaignsApi = createCampaignsApi(request);
  const systemApi = createSystemOperationsApi(request);
  const assistApi = createIngestionLlmAssistApi(request);
  const sequenceApi = createSequenceEnrollmentsApi(request);
  const observabilityApi = createObservabilityApi(request);

  const [clientsRes, campaignsRes, healthRes, preflightRes, exceptionsRes, enrollmentsRes, timelineRes] = await Promise.allSettled([
    clientsApi.list(),
    campaignsApi.list(),
    systemApi.getHealth(),
    systemApi.getLatestPreflight(),
    assistApi.listReviewQueue({ limit: 25 }),
    sequenceApi.list({ limit: 80 }),
    observabilityApi.timeline({ entityType: "campaign", limit: 8 })
  ]);

  const degraded: string[] = [];
  const read = <T>(label: string, result: PromiseSettledResult<T>, fallback: T): T => {
    if (result.status === "fulfilled") return result.value;
    degraded.push(`${label}: ${result.reason instanceof Error ? result.reason.message : "request failed"}`);
    return fallback;
  };

  const clients = read("clients", clientsRes, [] as Record<string, unknown>[]);
  const campaigns = read("campaigns", campaignsRes, [] as Record<string, unknown>[]);
  const health = read("system-health", healthRes, null as Awaited<ReturnType<ReturnType<typeof createSystemOperationsApi>["getHealth"]>> | null);
  const latestPreflight = read("latest-preflight", preflightRes, null as Awaited<ReturnType<ReturnType<typeof createSystemOperationsApi>["getLatestPreflight"]>>);
  const exceptions = read("exception-queue", exceptionsRes, [] as Record<string, unknown>[]);
  const enrollments = read("sequence-enrollments", enrollmentsRes, [] as Record<string, unknown>[]);
  const timeline = read("timeline", timelineRes, [] as Array<{ id: string; eventType: string; entityType: string; timestamp: string; entityId: string }>);

  const onboardingMissing = clients.filter((client) => asString(client.status, "").toUpperCase() === "ONBOARDING");
  const blockedCampaigns = campaigns.filter((campaign) => {
    const status = asString(campaign.status, "").toUpperCase();
    return ["DRAFT", "AWAITING_LAUNCH_CHECKS", "PAUSED"].includes(status);
  });
  const failingEnrollments = enrollments.filter((item) => {
    const status = asString(item.status, "").toUpperCase();
    return status.includes("FAILED") || status.includes("BLOCK") || status.includes("ERROR");
  });

  const blockers: DashboardPriorityItem[] = blockedCampaigns.slice(0, 4).map((campaign, index) => ({
    id: asString(campaign.id, `blocked-${index}`),
    title: asString(campaign.campaignName, "Campaign requires attention"),
    subtitle: `Status: ${asString(campaign.status)}`,
    status: "down",
    href: "/admin/campaigns",
    actionLabel: "Open blocked campaigns"
  }));

  const attentionItems: DashboardPriorityItem[] = [
    {
      id: "exceptions",
      title: "LLM exceptions awaiting review",
      subtitle: "Candidate review queue needing manual decisions",
      status: exceptions.length > 0 ? "warn" : "ok",
      metric: `${exceptions.length}`,
      href: "/admin/ingestion-exceptions",
      actionLabel: "Review exceptions"
    },
    {
      id: "enrollments",
      title: "Sequence enrollment anomalies",
      subtitle: "Failed or blocked enrollments",
      status: failingEnrollments.length > 0 ? "warn" : "ok",
      metric: `${failingEnrollments.length}`,
      href: "/admin/sequence-enrollments",
      actionLabel: "Inspect enrollments"
    },
    {
      id: "suppressions",
      title: "Safety and suppression surface",
      subtitle: "Open suppression workflows and policy controls",
      status: "info",
      href: "/admin/suppressions",
      actionLabel: "Open suppressions"
    }
  ];

  const metrics: DashboardMetric[] = [
    {
      key: "blocked-campaigns",
      label: "Launch blockers",
      value: String(blockedCampaigns.length),
      tone: blockedCampaigns.length > 0 ? "down" : "ok",
      hint: "Campaigns not launch-ready"
    },
    {
      key: "onboarding-incomplete",
      label: "Onboarding incomplete",
      value: String(onboardingMissing.length),
      tone: onboardingMissing.length > 0 ? "warn" : "ok",
      hint: "Clients still in onboarding"
    },
    {
      key: "runtime-status",
      label: "Runtime status",
      value: health?.status ?? "unknown",
      tone: health?.status === "ok" ? "ok" : health?.status === "warning" ? "warn" : "degraded",
      hint: (() => {
        const reasonCodes = asObject(health).reasonCodes;
        return Array.isArray(reasonCodes) && reasonCodes.length > 0 ? `${reasonCodes.length} reason codes` : "No reason codes";
      })()
    },
    {
      key: "latest-preflight",
      label: "Latest preflight",
      value: latestPreflight?.status ?? "none",
      tone: latestPreflight?.status === "passed" ? "ok" : latestPreflight?.status === "warn" ? "warn" : "degraded",
      hint: latestPreflight?.completedAt ?? "No completed run"
    }
  ];

  const recentChanges: DashboardChangeItem[] = timeline.map((entry) => ({
    id: entry.id,
    title: `${entry.entityType} · ${entry.eventType}`,
    subtitle: `entityId: ${entry.entityId}`,
    timestamp: entry.timestamp,
    href: "/admin/system"
  }));

  const quickActions: DashboardQuickAction[] = [
    { id: "new-client", label: "Create Client", href: "/admin/clients/new" },
    { id: "new-campaign", label: "Create Campaign", href: "/admin/campaigns/new" },
    { id: "launch-checks", label: "Run Launch Checks", href: "/admin/campaigns", tone: "warn" },
    { id: "review-exceptions", label: "Review Exceptions", href: "/admin/ingestion-exceptions", tone: "warn" },
    { id: "suppressions", label: "Open Suppressions", href: "/admin/suppressions" },
    { id: "system-ops", label: "Open System Ops", href: "/admin/system" }
  ];

  return {
    metrics,
    blockers,
    attentionItems,
    recentChanges,
    quickActions,
    degraded
  };
}

export type { AdminDashboardData };
