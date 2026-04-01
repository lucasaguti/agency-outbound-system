import type { ApiRequest } from "@/lib/api-client";

export type SeedResearchProfileRecord = Record<string, unknown>;
export type ResearchRunRecord = Record<string, unknown>;
export type ResearchDuplicateRecord = Record<string, unknown>;
export type FieldProvenanceRecord = Record<string, unknown>;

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
    listDuplicateAccounts(input?: {
      clientId?: string;
      campaignId?: string;
      decisionStatus?: "PROPOSED" | "APPROVED" | "REJECTED";
      limit?: number;
    }) {
      const query = new URLSearchParams();
      if (input?.clientId) query.set("clientId", input.clientId);
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (input?.decisionStatus) query.set("decisionStatus", input.decisionStatus);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<ResearchDuplicateRecord[]>(`/ingestion/research/duplicates/accounts${suffix ? `?${suffix}` : ""}`);
    },
    listDuplicateContacts(input?: {
      clientId?: string;
      campaignId?: string;
      decisionStatus?: "PROPOSED" | "APPROVED" | "REJECTED";
      limit?: number;
    }) {
      const query = new URLSearchParams();
      if (input?.clientId) query.set("clientId", input.clientId);
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (input?.decisionStatus) query.set("decisionStatus", input.decisionStatus);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<ResearchDuplicateRecord[]>(`/ingestion/research/duplicates/contacts${suffix ? `?${suffix}` : ""}`);
    },
    mergeAccount(input: { accountHypothesisId: string; canonicalAccountId: string; decisionReason?: string }) {
      return request<Record<string, unknown>>("/ingestion/research/merge/account", {
        method: "POST",
        body: input
      });
    },
    mergeContact(input: { contactHypothesisId: string; canonicalContactId: string; decisionReason?: string }) {
      return request<Record<string, unknown>>("/ingestion/research/merge/contact", {
        method: "POST",
        body: input
      });
    },
    reviewDecision(input: {
      candidateType: "ACCOUNT_HYPOTHESIS" | "CONTACT_HYPOTHESIS";
      candidateId: string;
      action: "approve" | "reject";
      reason?: string;
    }) {
      return request<Record<string, unknown>>("/ingestion/research/review/decision", {
        method: "POST",
        body: input
      });
    },
    getProvenance(input: { candidateType: "ACCOUNT_HYPOTHESIS" | "CONTACT_HYPOTHESIS"; candidateId: string }) {
      const query = new URLSearchParams();
      query.set("candidateType", input.candidateType);
      query.set("candidateId", input.candidateId);
      return request<FieldProvenanceRecord[]>(`/ingestion/research/provenance?${query.toString()}`);
    },
    getCandidateGeography(input: { candidateType: "ACCOUNT_HYPOTHESIS" | "CONTACT_HYPOTHESIS"; candidateId: string }) {
      const query = new URLSearchParams();
      query.set("candidateType", input.candidateType);
      query.set("candidateId", input.candidateId);
      return request<Record<string, unknown>[]>(`/ingestion/research/candidates/geography?${query.toString()}`);
    },
    rerunCandidateGeography(input: {
      candidateType: "ACCOUNT_HYPOTHESIS" | "CONTACT_HYPOTHESIS";
      candidateId: string;
      forceLlm?: boolean;
      reason?: string;
    }) {
      return request<Record<string, unknown>[]>("/ingestion/research/candidates/geography/rerun", {
        method: "POST",
        body: input
      });
    },
    getCandidateSendability(input: { candidateType: "ACCOUNT_HYPOTHESIS" | "CONTACT_HYPOTHESIS"; candidateId: string }) {
      const query = new URLSearchParams();
      query.set("candidateType", input.candidateType);
      query.set("candidateId", input.candidateId);
      return request<Record<string, unknown>>(`/ingestion/research/candidates/sendability?${query.toString()}`);
    },
    handoffCandidate(input: { candidateType: "CONTACT_HYPOTHESIS"; candidateId: string; reason?: string }) {
      return request<Record<string, unknown>>("/ingestion/research/candidates/handoff", {
        method: "POST",
        body: input
      });
    },
    listSendableQueue(input?: { clientId?: string; campaignId?: string; limit?: number }) {
      const query = new URLSearchParams();
      if (input?.clientId) query.set("clientId", input.clientId);
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<Record<string, unknown>[]>(`/ingestion/research/sendable-queue${suffix ? `?${suffix}` : ""}`);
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

