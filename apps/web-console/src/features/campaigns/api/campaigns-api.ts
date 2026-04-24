import type { ApiRequest } from "@/lib/api-client";

export type CampaignRecord = Record<string, unknown>;
export type CampaignCheckRecord = Record<string, unknown>;
export type CopyReviewRecord = Record<string, unknown>;
export type CampaignMaterializationSummaryRecord = Record<string, unknown>;

type CopyReviewStatus = "PASS" | "WARNING" | "FAIL";

type CopyReviewMutationInput = {
  campaignId: string;
  templateId?: string;
  reviewStatus: CopyReviewStatus;
  wordCount?: number;
  subjectLowercaseFlag?: boolean;
  singleIdeaFlag?: boolean;
  questionCtaFlag?: boolean;
  genericOpeningFlag?: boolean;
  multiValuePropFlag?: boolean;
  lengthWarningFlag?: boolean;
  notes?: string;
  reviewedBy?: string;
};

export function createCampaignsApi(request: ApiRequest) {
  return {
    list() {
      return request<CampaignRecord[]>("/campaigns");
    },
    get(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}`);
    },
    create(input: {
      campaignType: "BUSINESS" | "AGENCY";
      clientId?: string;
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
    update(
      campaignId: string,
      input: {
        campaignType?: "BUSINESS" | "AGENCY";
        clientId?: string | null;
      } & Record<string, unknown>
    ) {
      return request<CampaignRecord>(`/campaigns/${campaignId}`, { method: "PATCH", body: input });
    },
    moveToAwaitingLaunchChecks(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}/awaiting-launch-checks`, { method: "POST" });
    },
    runLaunchChecks(campaignId: string) {
      return request<CampaignCheckRecord>(`/campaigns/${campaignId}/launch-checks`, { method: "POST" });
    },
    materializeLeadsNow(campaignId: string) {
      return request<CampaignMaterializationSummaryRecord>(`/campaigns/${campaignId}/materialize-leads`, {
        method: "POST"
      });
    },
    getMaterializationSummary(campaignId: string) {
      return request<CampaignMaterializationSummaryRecord>(`/campaigns/${campaignId}/materialization-summary`);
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
      return request<CopyReviewRecord[]>(`/campaign-copy-reviews${query}`);
    },
    createCopyReview(input: CopyReviewMutationInput) {
      return request<CopyReviewRecord>("/campaign-copy-reviews", {
        method: "POST",
        body: input
      });
    },
    updateCopyReview(reviewId: string, input: Partial<CopyReviewMutationInput>) {
      return request<CopyReviewRecord>(`/campaign-copy-reviews/${reviewId}`, {
        method: "PATCH",
        body: input
      });
    },
    deleteCopyReview(reviewId: string) {
      return request<CopyReviewRecord>(`/campaign-copy-reviews/${reviewId}`, {
        method: "DELETE"
      });
    }
  };
}

