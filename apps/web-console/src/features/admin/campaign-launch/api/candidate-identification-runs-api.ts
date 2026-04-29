import type { ApiRequest } from "@/lib/api-client";

export type CandidateIdentificationRunRecord = Record<string, unknown>;
export type CandidateIdentificationRunLane = "LANE_A" | "LANE_B";

export function createCandidateIdentificationRunsApi(request: ApiRequest) {
  return {
    create(input: {
      campaignId: string;
      lane: CandidateIdentificationRunLane;
      requestedCandidateCount: number;
      tokenBudgetLimit?: number;
    }) {
      return request<CandidateIdentificationRunRecord>("/candidate-identification-runs", {
        method: "POST",
        body: input
      });
    },
    list(input?: { campaignId?: string; limit?: number }) {
      const query = new URLSearchParams();
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<CandidateIdentificationRunRecord[]>(`/candidate-identification-runs${suffix ? `?${suffix}` : ""}`);
    }
  };
}

