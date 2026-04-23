import type { ApiRequest } from "@/lib/api-client";

export type CampaignSandboxSessionRecord = Record<string, unknown>;

export type SandboxSignoffVerdict =
  | "READY_FOR_LIVE_CONSIDERATION"
  | "NEEDS_COPY_REVISION"
  | "NEEDS_LEAD_QUALIFICATION_CHANGES"
  | "NEEDS_SYSTEM_POLICY_FIX";

export function createCampaignSandboxApi(request: ApiRequest) {
  return {
    listSessions(input?: { campaignId?: string; limit?: number }) {
      const query = new URLSearchParams();
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<CampaignSandboxSessionRecord[]>(`/campaign-sandbox-sessions${suffix ? `?${suffix}` : ""}`);
    },
    getSession(sessionId: string) {
      return request<CampaignSandboxSessionRecord>(`/campaign-sandbox-sessions/${encodeURIComponent(sessionId)}`);
    },
    startSession(
      sessionId: string,
      input?: {
        realSampleLimit?: number;
        manualContactIds?: string[];
        syntheticLeads?: Record<string, unknown>[];
        startReason?: string;
      }
    ) {
      return request<CampaignSandboxSessionRecord>(`/campaign-sandbox-sessions/${encodeURIComponent(sessionId)}/start`, {
        method: "POST",
        body: input ?? {}
      });
    },
    async submitReviewState(
      sessionId: string,
      input: {
        verdict: SandboxSignoffVerdict;
        reviewerName: string;
        notes?: string;
      }
    ) {
      return {
        sessionId,
        verdict: input.verdict,
        reviewerName: input.reviewerName,
        notes: input.notes ?? "",
        submittedAt: new Date().toISOString()
      } as Record<string, unknown>;
    }
  };
}

