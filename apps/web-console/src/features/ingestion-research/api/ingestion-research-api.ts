import type { ApiRequest } from "@/lib/api-client";

export type SeedResearchProfileRecord = Record<string, unknown>;
export type ResearchRunRecord = Record<string, unknown>;

export function createIngestionResearchApi(request: ApiRequest) {
  return {
    listSeedProfiles(input?: {
      clientId?: string;
      campaignId?: string;
      status?: string;
      createdAfter?: string;
      createdBefore?: string;
      limit?: number;
    }) {
      const query = new URLSearchParams();
      if (input?.clientId) query.set("clientId", input.clientId);
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (input?.status) query.set("status", input.status);
      if (input?.createdAfter) query.set("createdAfter", input.createdAfter);
      if (input?.createdBefore) query.set("createdBefore", input.createdBefore);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<SeedResearchProfileRecord[]>(`/ingestion/research/seed-profiles${suffix ? `?${suffix}` : ""}`);
    },
    getSeedProfile(profileId: string) {
      return request<SeedResearchProfileRecord>(`/ingestion/research/seed-profiles/${encodeURIComponent(profileId)}`);
    },
    createSeedProfile(input: Record<string, unknown>) {
      return request<SeedResearchProfileRecord>("/ingestion/research/seed-profiles", {
        method: "POST",
        body: input
      });
    },
    createSeedProfilesBulk(input: { items: Record<string, unknown>[] }) {
      return request<{ createdCount: number; created: SeedResearchProfileRecord[] }>("/ingestion/research/seed-profiles/bulk", {
        method: "POST",
        body: input
      });
    },
    runSeedProfile(profileId: string, input?: Record<string, unknown>) {
      return request<ResearchRunRecord>(`/ingestion/research/seed-profiles/${encodeURIComponent(profileId)}/run`, {
        method: "POST",
        body: input ?? {}
      });
    },
    listRuns(input?: {
      clientId?: string;
      campaignId?: string;
      seedResearchProfileId?: string;
      laneType?: string;
      status?: string;
      startedAfter?: string;
      startedBefore?: string;
      limit?: number;
    }) {
      const query = new URLSearchParams();
      if (input?.clientId) query.set("clientId", input.clientId);
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (input?.seedResearchProfileId) query.set("seedResearchProfileId", input.seedResearchProfileId);
      if (input?.laneType) query.set("laneType", input.laneType);
      if (input?.status) query.set("status", input.status);
      if (input?.startedAfter) query.set("startedAfter", input.startedAfter);
      if (input?.startedBefore) query.set("startedBefore", input.startedBefore);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<ResearchRunRecord[]>(`/ingestion/research/runs${suffix ? `?${suffix}` : ""}`);
    },
    getRun(runId: string) {
      return request<ResearchRunRecord>(`/ingestion/research/runs/${encodeURIComponent(runId)}`);
    },
    getRunEvidence(runId: string) {
      return request<Record<string, unknown>>(`/ingestion/research/runs/${encodeURIComponent(runId)}/evidence`);
    },
    getRunHypotheses(runId: string) {
      return request<Record<string, unknown>>(`/ingestion/research/runs/${encodeURIComponent(runId)}/hypotheses`);
    },
    getRunGeography(runId: string) {
      return request<Record<string, unknown>>(`/ingestion/research/runs/${encodeURIComponent(runId)}/geography`);
    },
    rerun(runId: string, input: { rerunReason: string; rerunKind?: string; forceRerun?: boolean }) {
      return request<ResearchRunRecord>(`/ingestion/research/runs/${encodeURIComponent(runId)}/rerun`, {
        method: "POST",
        body: input
      });
    },
    createDiscoveryRun(input: Record<string, unknown>) {
      return request<ResearchRunRecord>("/ingestion/research/discovery-runs", {
        method: "POST",
        body: input
      });
    }
  };
}

