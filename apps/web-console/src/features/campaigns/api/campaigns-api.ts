import type { ApiRequest } from "@/lib/api-client";

export type CampaignRecord = Record<string, unknown>;
export type CampaignCheckRecord = Record<string, unknown>;

export function createCampaignsApi(request: ApiRequest) {
  return {
    list() {
      return request<CampaignRecord[]>("/campaigns");
    },
    get(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}`);
    },
    create(input: {
      clientId: string;
      clientProfileId: string;
      playbookVersionId: string;
      offerProfileId: string;
      sequencePresetId: string;
      campaignName: string;
      icpSummary: string;
      handoffType: string;
      personalizationMode?: "MINIMAL" | "LIGHT" | "DEEP";
      icpDefinition?: Record<string, unknown>;
      geographyScope?: Record<string, unknown>;
      templateSet?: Record<string, unknown>;
      launchHypothesis?: string;
      successMetricDefinition?: string;
      dailySendCap?: number;
      minimumEvaluationDays?: number;
      minimumEvaluationSentCount?: number;
    }) {
      return request<CampaignRecord>("/campaigns", { method: "POST", body: input });
    },
    update(campaignId: string, input: Record<string, unknown>) {
      return request<CampaignRecord>(`/campaigns/${campaignId}`, { method: "PATCH", body: input });
    },
    moveToAwaitingLaunchChecks(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}/awaiting-launch-checks`, { method: "POST" });
    },
    runLaunchChecks(campaignId: string) {
      return request<CampaignCheckRecord>(`/campaigns/${campaignId}/launch-checks`, { method: "POST" });
    },
    approve(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}/approve`, { method: "POST" });
    },
    activate(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}/activate`, { method: "POST" });
    },
    pause(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}/pause`, { method: "POST" });
    },
    complete(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}/complete`, { method: "POST" });
    },
    overrideProtectedFields(
      campaignId: string,
      input: {
        overrideReason: string;
        reviewedBy?: string;
        primaryTemplateIds?: string[];
        offerProfileId?: string;
        sequencePresetId?: string;
        icpDefinition?: Record<string, unknown>;
        templateSet?: Record<string, unknown>;
      }
    ) {
      return request<CampaignRecord>(`/campaigns/${campaignId}/protected-fields-override`, {
        method: "POST",
        body: input
      });
    },
    listEvaluationWindows() {
      return request<Record<string, unknown>[]>("/campaign-evaluation-windows");
    },
    getEvaluationWindow(campaignId: string) {
      return request<Record<string, unknown>>(`/campaign-evaluation-windows/${campaignId}`);
    },
    listCopyReviews(campaignId?: string) {
      const query = campaignId ? `?campaignId=${encodeURIComponent(campaignId)}` : "";
      return request<Record<string, unknown>[]>(`/campaign-copy-reviews${query}`);
    }
  };
}

