import type { ApiRequest } from "@/lib/api-client";

export type LlmReviewCandidateRecord = Record<string, unknown>;
export type SendableSummaryRecord = {
  summary: Record<string, unknown>;
  contacts: Record<string, unknown>[];
};

export function createIngestionLlmAssistApi(request: ApiRequest) {
  return {
    listReviewQueue(input?: { clientId?: string; campaignId?: string; limit?: number }) {
      const query = new URLSearchParams();
      if (input?.clientId) query.set("clientId", input.clientId);
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<LlmReviewCandidateRecord[]>(
        `/ingestion-llm-assist/contact-candidates/review-queue${suffix ? `?${suffix}` : ""}`
      );
    },
    getContactCandidate(candidateId: string) {
      return request<LlmReviewCandidateRecord>(`/ingestion-llm-assist/contact-candidates/${candidateId}`);
    },
    runContactCandidate(candidateId: string, input?: { dryRun?: boolean }) {
      return request<LlmReviewCandidateRecord>(`/ingestion-llm-assist/contact-candidates/${candidateId}/run`, {
        method: "POST",
        body: input ?? {}
      });
    },
    runAccountCandidate(candidateId: string, input?: { dryRun?: boolean }) {
      return request<LlmReviewCandidateRecord>(`/ingestion-llm-assist/account-candidates/${candidateId}/run`, {
        method: "POST",
        body: input ?? {}
      });
    },
    override(candidateId: string, input: { action: "approve" | "reject"; reason?: string }) {
      return request<LlmReviewCandidateRecord>(`/ingestion-llm-assist/contact-candidates/${candidateId}/override`, {
        method: "POST",
        body: input
      });
    },
    listSendableSummary(input?: { clientId?: string; campaignId?: string; limit?: number }) {
      const query = new URLSearchParams();
      if (input?.clientId) query.set("clientId", input.clientId);
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<SendableSummaryRecord>(`/ingestion-llm-assist/sendable-summary${suffix ? `?${suffix}` : ""}`);
    }
  };
}

