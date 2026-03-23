import type { ApiRequest } from "@/lib/api-client";

export type CampaignRecord = Record<string, unknown>;

export function createCampaignsApi(request: ApiRequest) {
  return {
    list() {
      return request<CampaignRecord[]>("/campaigns");
    },
    get(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}`);
    }
  };
}

