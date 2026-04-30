import { createCampaignsApi } from "@/features/campaigns/api/campaigns-api";
import { createReportsApi } from "@/features/reports/api/reports-api";
import { asArray, asObject, asString } from "@/features/client/shared/value-utils";
import type { DashboardChangeItem, DashboardMetric, DashboardPriorityItem } from "@/components/dashboard/dashboard-types";
import type { ApiRequest } from "@/lib/api-client";

type ClientDashboardData = {
  metrics: DashboardMetric[];
  campaignHighlights: DashboardPriorityItem[];
  narrative: {
    reportSummary: string;
    handoffSummary: string;
    progressSummary: string;
  };
  recentHandoffs: DashboardChangeItem[];
  degraded: string[];
};

export async function loadClientDashboard(request: ApiRequest, clientId: string): Promise<ClientDashboardData> {
  const reportsApi = createReportsApi(request);
  const campaignsApi = createCampaignsApi(request);

  const [overviewRes, reportsRes, campaignsRes] = await Promise.allSettled([
    reportsApi.getClientOverview(clientId),
    reportsApi.list({ clientId, limit: 8 }),
    campaignsApi.list()
  ]);

  const degraded: string[] = [];
  const read = <T>(label: string, result: PromiseSettledResult<T>, fallback: T): T => {
    if (result.status === "fulfilled") return result.value;
    degraded.push(`${label}: ${result.reason instanceof Error ? result.reason.message : "request failed"}`);
    return fallback;
  };

  const overview = read("client-overview", overviewRes, {} as Record<string, unknown>);
  const reports = read("reports", reportsRes, [] as Record<string, unknown>[]);
  const campaigns = read("campaigns", campaignsRes, [] as Record<string, unknown>[]);

  const activeCampaigns = asArray(asObject(overview).activeCampaigns);
  const latestReport = asObject(asObject(overview).latestReport);

  const recentHandoffs = asArray(asObject(overview).recentHandoffs).slice(0, 5).map((entry, index) => ({
    id: asString(entry.id, `handoff-${index}`),
    title: `${asString(entry.campaignName, "Campaign")} · ${asString(entry.status, "OPEN")}`,
    subtitle: asString(entry.notes, "No notes available"),
    timestamp: asString(entry.updatedAt, asString(entry.createdAt, "")),
    href: "/client/handoffs"
  }));

  const campaignHighlights: DashboardPriorityItem[] = activeCampaigns.slice(0, 6).map((campaign, index) => ({
    id: asString(campaign.id, `campaign-${index}`),
    title: asString(campaign.campaignName, "Campaign"),
    subtitle: `Status: ${asString(campaign.status, "UNKNOWN")}`,
    status: asString(campaign.status, "").toUpperCase() === "ACTIVE" ? "ok" : "info",
    metric: asString(campaign.leadPoolWarningStatus, "NORMAL"),
    href: "/client/campaigns",
    actionLabel: "Open campaigns"
  }));

  const reportDelivery = asString(latestReport.deliveryStatus, "UNKNOWN");
  const metrics: DashboardMetric[] = [
    {
      key: "active-campaigns",
      label: "Active campaigns",
      value: String(activeCampaigns.length),
      tone: activeCampaigns.length > 0 ? "ok" : "info",
      hint: "Campaigns currently in flight"
    },
    {
      key: "open-handoffs",
      label: "Recent handoffs",
      value: String(recentHandoffs.length),
      tone: recentHandoffs.length > 0 ? "warn" : "ok",
      hint: "Most recent visible handoff events"
    },
    {
      key: "latest-report",
      label: "Latest report",
      value: asString(latestReport.reportingPeriodEnd, "none"),
      tone: Object.keys(latestReport).length > 0 ? "ok" : "info",
      hint: `Delivery: ${reportDelivery}`
    },
    {
      key: "report-count",
      label: "Report history",
      value: String(reports.length),
      tone: reports.length > 0 ? "ok" : "info",
      hint: "Recent generated reports"
    }
  ];

  const narrative = {
    reportSummary:
      Object.keys(latestReport).length === 0
        ? "No weekly report has been generated yet."
        : `Latest report covers ${asString(latestReport.reportingPeriodStart)} to ${asString(latestReport.reportingPeriodEnd)} with delivery status ${reportDelivery}.`,
    handoffSummary:
      recentHandoffs.length === 0
        ? "No recent handoffs were recorded."
        : `${recentHandoffs.length} recent handoff updates are available in your timeline.`,
    progressSummary:
      activeCampaigns.length === 0
        ? "There are no active campaigns yet."
        : `${activeCampaigns.length} campaign(s) are active or approved and visible in your overview.`
  };

  void campaigns;

  return {
    metrics,
    campaignHighlights,
    narrative,
    recentHandoffs,
    degraded
  };
}

export type { ClientDashboardData };

