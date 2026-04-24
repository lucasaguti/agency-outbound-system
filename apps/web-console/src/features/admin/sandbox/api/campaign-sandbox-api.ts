import type { ApiRequest } from "@/lib/api-client";

export type CampaignSandboxSessionRecord = Record<string, unknown>;

export type CampaignSandboxModeValue = "IMMEDIATE" | "ACCELERATED" | "STEP_THROUGH";
export type CampaignSandboxLeadSourceModeValue = "REAL_SAMPLE" | "SYNTHETIC" | "MANUAL_SELECTION" | "MIXED";

export type SandboxSignoffVerdict =
  | "READY_FOR_LIVE_CONSIDERATION"
  | "NEEDS_COPY_REVISION"
  | "NEEDS_LEAD_QUALIFICATION_CHANGES"
  | "NEEDS_SYSTEM_POLICY_FIX";

export function createCampaignSandboxApi(request: ApiRequest) {
  return {
    createSession(input: {
      campaignId: string;
      mode: CampaignSandboxModeValue;
      leadSourceMode: CampaignSandboxLeadSourceModeValue;
      notes?: string;
      comparisonBaselineSessionId?: string;
    }) {
      return request<CampaignSandboxSessionRecord>("/campaign-sandbox-sessions", {
        method: "POST",
        body: input
      });
    },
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
    async getMaterializationSummary(sessionId: string) {
      const session = await request<CampaignSandboxSessionRecord>(`/campaign-sandbox-sessions/${encodeURIComponent(sessionId)}`);
      const artifacts = Array.isArray((session as Record<string, unknown>).artifacts)
        ? ((session as Record<string, unknown>).artifacts as Array<Record<string, unknown>>)
        : [];
      const summaryArtifact =
        artifacts.find((artifact) => String(artifact.artifactType ?? "") === "sandbox.runtime.lead-materialization-summary") ?? null;
      const traceArtifact =
        artifacts.find((artifact) => String(artifact.artifactType ?? "") === "sandbox.runtime.lead-materialization-trace") ?? null;

      return {
        sessionId,
        summary: (summaryArtifact?.payload ?? null) as Record<string, unknown> | null,
        trace: (traceArtifact?.payload ?? null) as Record<string, unknown> | null,
        reasonCodes: Array.isArray((summaryArtifact?.payload as Record<string, unknown> | undefined)?.reasonCodes)
          ? (((summaryArtifact?.payload as Record<string, unknown> | undefined)?.reasonCodes ?? []) as unknown[]).map((row) =>
              String(row)
            )
          : []
      } as Record<string, unknown>;
    },
    async materializeSessionLeads(sessionId: string) {
      return this.getMaterializationSummary(sessionId);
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

