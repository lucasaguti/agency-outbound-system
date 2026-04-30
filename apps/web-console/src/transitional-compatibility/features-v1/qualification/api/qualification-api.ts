import type { ApiRequest } from "@/lib/api-client";

export type QualificationRecord = Record<string, unknown>;

export function createQualificationApi(request: ApiRequest) {
  return {
    list(input?: {
      result?: "APPROVED" | "REJECTED" | "REVIEW_REQUIRED";
      campaignId?: string;
      clientId?: string;
      buyerRole?: string;
      q?: string;
      limit?: number;
    }) {
      const query = new URLSearchParams();
      if (input?.result) query.set("result", input.result);
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (input?.clientId) query.set("clientId", input.clientId);
      if (input?.buyerRole) query.set("buyerRole", input.buyerRole);
      if (input?.q) query.set("q", input.q);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<QualificationRecord[]>(`/lead-qualification${suffix ? `?${suffix}` : ""}`);
    },
    get(recordId: string) {
      return request<QualificationRecord>(`/lead-qualification/${recordId}`);
    },
    review(
      recordId: string,
      input: {
        qualificationResult: "APPROVED" | "REJECTED" | "REVIEW_REQUIRED";
        reviewReason?: string;
      }
    ) {
      return request<QualificationRecord>(`/lead-qualification/${recordId}/review`, {
        method: "PATCH",
        body: input
      });
    },
    listReviewQueue(input?: { campaignId?: string; clientId?: string }) {
      const query = new URLSearchParams();
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (input?.clientId) query.set("clientId", input.clientId);
      const suffix = query.toString();
      return request<QualificationRecord[]>(`/lead-qualification/review-queue/list${suffix ? `?${suffix}` : ""}`);
    }
  };
}

