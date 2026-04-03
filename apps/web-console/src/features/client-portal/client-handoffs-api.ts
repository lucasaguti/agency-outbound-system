import { createReportsApi } from "@/features/reports/api/reports-api";
import { asArray, asObject, asString } from "@/features/client/shared/value-utils";
import type { ApiRequest } from "@/lib/api-client";

export type ClientHandoffMilestone = {
  id: string;
  title: string;
  stateLabel: string;
  scheduleLabel: string;
  updatedAt: string;
  campaignLabel: string;
  note: string;
  threadContext: string;
};

export async function loadClientHandoffMilestones(request: ApiRequest, clientId: string): Promise<ClientHandoffMilestone[]> {
  const reportsApi = createReportsApi(request);
  const overview = await reportsApi.getClientOverview(clientId);
  const campaigns = asArray(overview.activeCampaigns);

  const rows = await Promise.all(
    campaigns.map(async (campaign) => {
      const campaignId = asString(campaign.id, "");
      if (!campaignId) return [] as Record<string, unknown>[];
      const handoffs = await reportsApi.getCampaignHandoffs(campaignId, 100);
      return handoffs.map((handoff) => ({
        ...handoff,
        campaignName: asString(campaign.campaignName, "Campaign")
      }));
    })
  );

  return rows
    .flat()
    .map((item, index) => {
      const row = asObject(item);
      const scheduledAt = asString(row.scheduledAt, "");
      const heldAt = asString(row.heldAt, "");
      const scheduleLabel = scheduledAt || heldAt ? `Scheduled ${scheduledAt || "n/a"} · Held ${heldAt || "n/a"}` : "Schedule pending";
      return {
        id: asString(row.id, `handoff-${index}`),
        title: `${asString(row.campaignName, "Campaign")} · ${asString(row.handoffType, "Handoff")}`,
        stateLabel: asString(row.status, "OPEN"),
        scheduleLabel,
        updatedAt: asString(row.updatedAt, asString(row.createdAt, "")),
        campaignLabel: asString(row.campaignName, asString(row.campaignId, "Campaign")),
        note: Boolean(row.clientVisibleFlag) ? asString(row.notes, "No additional note provided.") : "Additional internal notes are not shown in this view.",
        threadContext: asString(row.threadId, "not shared")
      };
    })
    .sort((a, b) => new Date(b.updatedAt || "1970-01-01").getTime() - new Date(a.updatedAt || "1970-01-01").getTime());
}

