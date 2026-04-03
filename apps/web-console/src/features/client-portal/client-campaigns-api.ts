import { createReportsApi } from "@/features/reports/api/reports-api";
import { asArray, asObject, asString } from "@/features/client/shared/value-utils";
import type { ApiRequest } from "@/lib/api-client";

export type ClientCampaignRow = {
  id: string;
  campaignName: string;
  status: string;
  activeWindow: string;
  recentActivity: string;
  latestReportLabel: string;
  latestReportHref: string;
  handoffCount: number;
};

export type ClientCampaignsViewModel = {
  rows: ClientCampaignRow[];
  summary: string;
};

export async function loadClientCampaignsView(request: ApiRequest, clientId: string): Promise<ClientCampaignsViewModel> {
  const reportsApi = createReportsApi(request);
  const overview = await reportsApi.getClientOverview(clientId);

  const activeCampaigns = asArray(asObject(overview).activeCampaigns);
  const latestReport = asObject(asObject(overview).latestReport);
  const reportLabel =
    Object.keys(latestReport).length > 0
      ? `${asString(latestReport.reportingPeriodStart, "n/a")} → ${asString(latestReport.reportingPeriodEnd, "n/a")}`
      : "No report yet";

  const rows = await Promise.all(
    activeCampaigns.map(async (campaign, index) => {
      const campaignId = asString(campaign.id, `campaign-${index}`);
      let handoffCount = 0;
      if (campaignId) {
        try {
          const handoffs = await reportsApi.getCampaignHandoffs(campaignId, 100);
          handoffCount = handoffs.length;
        } catch {
          handoffCount = 0;
        }
      }

      return {
        id: campaignId,
        campaignName: asString(campaign.campaignName, "Campaign"),
        status: asString(campaign.status, "UNKNOWN"),
        activeWindow: `${asString(campaign.createdAt, "recently")} → ${asString(campaign.updatedAt, "now")}`,
        recentActivity: `Most recent update at ${asString(campaign.updatedAt, "unknown time")}`,
        latestReportLabel: reportLabel,
        latestReportHref: "/client/reports",
        handoffCount
      };
    })
  );

  return {
    rows,
    summary:
      rows.length === 0
        ? "No active campaigns are visible yet."
        : `${rows.length} campaign(s) are currently visible with progress and milestone updates.`
  };
}

