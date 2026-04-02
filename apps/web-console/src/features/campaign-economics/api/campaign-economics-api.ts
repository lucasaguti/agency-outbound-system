import type { ApiRequest } from "@/lib/api-client";

export type CampaignEconomicsSnapshotRecord = Record<string, unknown>;

export function createCampaignEconomicsApi(request: ApiRequest) {
  return {
    listByCampaign(campaignId: string, limit?: number) {
      const query = typeof limit === "number" ? `?limit=${encodeURIComponent(String(limit))}` : "";
      return request<CampaignEconomicsSnapshotRecord[]>(`/campaign-economics/campaign/${encodeURIComponent(campaignId)}${query}`);
    },
    getSnapshot(snapshotId: string) {
      return request<CampaignEconomicsSnapshotRecord>(`/campaign-economics/${encodeURIComponent(snapshotId)}`);
    },
    generateSnapshot(input: {
      campaignId: string;
      periodStart?: string;
      periodEnd?: string;
      dryRun?: boolean;
    }) {
      return request<CampaignEconomicsSnapshotRecord>("/campaign-economics/snapshot", {
        method: "POST",
        body: {
          action: "generate_snapshot",
          payload: input
        }
      });
    }
  };
}

