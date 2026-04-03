import type { ApiRequest } from "@/lib/api-client";

export type CompositionRunRecord = Record<string, unknown>;

export function createCompositionApi(request: ApiRequest) {
  return {
    listRuns(input?: {
      campaignId?: string;
      sequenceEnrollmentId?: string;
      status?: string;
      compositionMode?: string;
      providerName?: string;
      fallbackUsed?: boolean;
      reviewRequired?: boolean;
      createdFrom?: string;
      createdTo?: string;
      limit?: number;
    }) {
      const query = new URLSearchParams();
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (input?.sequenceEnrollmentId) query.set("sequenceEnrollmentId", input.sequenceEnrollmentId);
      if (input?.status) query.set("status", input.status);
      if (input?.compositionMode) query.set("compositionMode", input.compositionMode);
      if (input?.providerName) query.set("providerName", input.providerName);
      if (typeof input?.fallbackUsed === "boolean") query.set("fallbackUsed", String(input.fallbackUsed));
      if (typeof input?.reviewRequired === "boolean") query.set("reviewRequired", String(input.reviewRequired));
      if (input?.createdFrom) query.set("createdFrom", input.createdFrom);
      if (input?.createdTo) query.set("createdTo", input.createdTo);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<CompositionRunRecord[]>(`/outbound-composition/runs${suffix ? `?${suffix}` : ""}`);
    },
    getRun(runId: string) {
      return request<CompositionRunRecord>(`/outbound-composition/runs/${runId}`);
    },
    getRunHistory(runId: string, input?: { limit?: number }) {
      const query = new URLSearchParams();
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<CompositionRunRecord[]>(`/outbound-composition/runs/${runId}/history${suffix ? `?${suffix}` : ""}`);
    },
    retryRun(
      runId: string,
      input: {
        reason: string;
        forceRerun?: boolean;
        useLatestPromptVersion?: boolean;
        regenerateContext?: boolean;
      }
    ) {
      return request<Record<string, unknown>>(`/outbound-composition/runs/${runId}/retry`, {
        method: "POST",
        body: input
      });
    },
    overrideRun(
      runId: string,
      input: {
        reason: string;
        action: "accept_deterministic_fallback" | "approve_manual_edit" | "mark_approved";
        subjectRendered?: string;
        bodyRendered?: string;
      }
    ) {
      return request<Record<string, unknown>>(`/outbound-composition/runs/${runId}/override`, {
        method: "POST",
        body: input
      });
    }
  };
}

