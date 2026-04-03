import { createCampaignsApi } from "@/features/campaigns/api/campaigns-api";
import { createReportsApi } from "@/features/reports/api/reports-api";
import { asArray, asObject, asString } from "@/features/client/shared/value-utils";
import type { DashboardMetric } from "@/components/dashboard/dashboard-types";
import type { ApiRequest } from "@/lib/api-client";

export type ClientNarrative = {
  id: string;
  title: string;
  summary: string;
  href: string;
  actionLabel: string;
};

export type ClientCampaignProgress = {
  id: string;
  campaignName: string;
  status: string;
  recentActivity: string;
  href: string;
};

export type ClientMilestone = {
  id: string;
  label: string;
  description: string;
  timestamp: string;
  href: string;
};

export type ClientReportShortcut = {
  id: string;
  label: string;
  description: string;
  href: string;
};

export type ClientHomeViewModel = {
  metrics: DashboardMetric[];
  narratives: ClientNarrative[];
  campaignProgress: ClientCampaignProgress[];
  milestones: ClientMilestone[];
  reportShortcuts: ClientReportShortcut[];
  latestReportPreview: {
    title: string;
    summary: string;
    href: string;
    available: boolean;
  };
  degraded: string[];
};

export async function loadClientHomeView(request: ApiRequest, clientId: string): Promise<ClientHomeViewModel> {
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
  const recentHandoffs = asArray(asObject(overview).recentHandoffs);

  const latestReportAvailable = Object.keys(latestReport).length > 0;
  const latestReportHref = latestReportAvailable ? `/client/reports/${asString(latestReport.id, "")}` : "/client/reports";
  const latestReportPeriod = `${asString(latestReport.reportingPeriodStart, "n/a")} to ${asString(latestReport.reportingPeriodEnd, "n/a")}`;

  const metrics: DashboardMetric[] = [
    {
      key: "active-campaigns",
      label: "Active campaigns",
      value: String(activeCampaigns.length),
      tone: activeCampaigns.length > 0 ? "ok" : "info",
      hint: "Campaigns currently progressing"
    },
    {
      key: "campaign-health",
      label: "Campaign health",
      value: activeCampaigns.some((campaign) => asString(campaign.status, "").toUpperCase() === "ACTIVE") ? "On track" : "Monitoring",
      tone: "ok",
      hint: "Based on visible campaign states"
    },
    {
      key: "recent-handoffs",
      label: "Recent handoffs",
      value: String(recentHandoffs.length),
      tone: recentHandoffs.length > 0 ? "warn" : "ok",
      hint: "Milestones updated recently"
    },
    {
      key: "latest-report",
      label: "Latest report",
      value: latestReportAvailable ? asString(latestReport.reportingPeriodEnd, "Available") : "Pending",
      tone: latestReportAvailable ? "ok" : "info",
      hint: latestReportAvailable ? "Summary ready" : "Will appear after generation"
    }
  ];

  const narratives: ClientNarrative[] = [
    {
      id: "latest-report-preview",
      title: "Latest report summary",
      summary: latestReportAvailable
        ? `Your latest report covers ${latestReportPeriod} with delivery status ${asString(latestReport.deliveryStatus, "unknown")}.`
        : "No weekly report is available yet. As soon as one is generated, a summary will appear here.",
      href: "/client/reports",
      actionLabel: "Open reports"
    },
    {
      id: "campaign-movement",
      title: "Campaign progress update",
      summary:
        activeCampaigns.length === 0
          ? "There are no active campaigns visible yet."
          : `${activeCampaigns.length} campaign(s) are currently active or approved, with recent movement visible in your campaign overview.`,
      href: "/client/campaigns",
      actionLabel: "Open campaigns"
    },
    {
      id: "handoff-milestones",
      title: "Handoff milestones",
      summary:
        recentHandoffs.length === 0
          ? "No handoff milestones were updated recently."
          : `${recentHandoffs.length} handoff milestone(s) were updated recently and are available for review.`,
      href: "/client/handoffs",
      actionLabel: "Open handoffs"
    }
  ];

  const campaignProgress: ClientCampaignProgress[] = activeCampaigns.slice(0, 6).map((campaign, index) => ({
    id: asString(campaign.id, `campaign-${index}`),
    campaignName: asString(campaign.campaignName, "Campaign"),
    status: asString(campaign.status, "UNKNOWN"),
    recentActivity: `Last updated ${asString(campaign.updatedAt, "recently")}`,
    href: "/client/campaigns"
  }));

  const milestones: ClientMilestone[] = recentHandoffs.slice(0, 8).map((handoff, index) => ({
    id: asString(handoff.id, `handoff-${index}`),
    label: `${asString(handoff.campaignName, "Campaign")} · ${asString(handoff.status, "OPEN")}`,
    description: asString(handoff.notes, "No additional note provided."),
    timestamp: asString(handoff.updatedAt, asString(handoff.createdAt, "")),
    href: "/client/handoffs"
  }));

  const reportShortcuts: ClientReportShortcut[] = reports.slice(0, 5).map((report, index) => ({
    id: asString(report.id, `report-${index}`),
    label: `${asString(report.reportingPeriodStart, "n/a")} → ${asString(report.reportingPeriodEnd, "n/a")}`,
    description: `Status: ${asString(report.deliveryStatus, "unknown")}`,
    href: `/client/reports/${asString(report.id, "")}`
  }));

  void campaigns;

  return {
    metrics,
    narratives,
    campaignProgress,
    milestones,
    reportShortcuts,
    latestReportPreview: {
      title: latestReportAvailable ? "Latest report is ready" : "Latest report is pending",
      summary: latestReportAvailable
        ? `Coverage period: ${latestReportPeriod}. Open the report for highlights and downloadable artifacts.`
        : "A new report summary will be shown automatically once report generation completes.",
      href: latestReportHref,
      available: latestReportAvailable
    },
    degraded
  };
}

