import type { ApiRequest } from "@/lib/api-client";

export type IngestionRunRecord = Record<string, unknown>;
export type AccountIngestionCandidateRecord = Record<string, unknown>;

export function createIngestionRunsApi(request: ApiRequest) {
  return {
    list(input?: {
      clientId?: string;
      campaignId?: string;
      status?: string;
      startedAfter?: string;
      startedBefore?: string;
      limit?: number;
    }) {
      const query = new URLSearchParams();
      if (input?.clientId) query.set("clientId", input.clientId);
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (input?.status) query.set("status", input.status);
      if (input?.startedAfter) query.set("startedAfter", input.startedAfter);
      if (input?.startedBefore) query.set("startedBefore", input.startedBefore);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<IngestionRunRecord[]>(`/ingestion/account-runs${suffix ? `?${suffix}` : ""}`);
    },
    get(runId: string) {
      return request<IngestionRunRecord>(`/ingestion/account-runs/${runId}`);
    },
    listCandidates(runId: string, input?: { status?: string; limit?: number }) {
      const query = new URLSearchParams();
      if (input?.status) query.set("status", input.status);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<AccountIngestionCandidateRecord[]>(`/ingestion/account-runs/${runId}/candidates${suffix ? `?${suffix}` : ""}`);
    },
    getCandidate(candidateId: string) {
      return request<AccountIngestionCandidateRecord>(`/ingestion/account-candidates/${candidateId}`);
    },
    create(input: {
      clientId: string;
      campaignId: string;
      primarySource?: string;
      secondaryValidationSources?: string[];
      dryRun?: boolean;
    }) {
      return request<IngestionRunRecord>("/ingestion/account-runs", {
        method: "POST",
        body: input
      });
    }
  };
}

