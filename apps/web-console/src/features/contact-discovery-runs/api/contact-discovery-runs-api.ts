import type { ApiRequest } from "@/lib/api-client";

export type ContactDiscoveryRunRecord = Record<string, unknown>;
export type ContactCandidateRecord = Record<string, unknown>;

export function createContactDiscoveryRunsApi(request: ApiRequest) {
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
      return request<ContactDiscoveryRunRecord[]>(`/contact-discovery/runs${suffix ? `?${suffix}` : ""}`);
    },
    get(runId: string) {
      return request<ContactDiscoveryRunRecord>(`/contact-discovery/runs/${runId}`);
    },
    listCandidates(runId: string, input?: { status?: string; emailVerificationStatus?: string; limit?: number }) {
      const query = new URLSearchParams();
      if (input?.status) query.set("status", input.status);
      if (input?.emailVerificationStatus) query.set("emailVerificationStatus", input.emailVerificationStatus);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<ContactCandidateRecord[]>(`/contact-discovery/runs/${runId}/candidates${suffix ? `?${suffix}` : ""}`);
    },
    getCandidate(candidateId: string) {
      return request<ContactCandidateRecord>(`/contact-discovery/candidates/${candidateId}`);
    },
    create(input: {
      clientId: string;
      campaignId: string;
      accountIds?: string[];
      limitPerAccount?: number;
      dryRun?: boolean;
      enrichmentSource?: string;
      emailVerificationSource?: string;
      minimumAccountLinkConfidence?: number;
    }) {
      return request<ContactDiscoveryRunRecord>("/contact-discovery/runs", {
        method: "POST",
        body: input
      });
    },
    reviewCandidate(
      candidateId: string,
      input: { action: "approve" | "reject" | "mark_duplicate" | "mark_invalid"; reason?: string; linkedContactId?: string }
    ) {
      return request<ContactCandidateRecord>(`/contact-discovery/candidates/${candidateId}/review`, {
        method: "POST",
        body: input
      });
    }
  };
}

