import type { ApiRequest } from "@/lib/api-client";

export type SendingIdentityRecord = Record<string, unknown>;

export type SendingIdentityDnsRecord = Record<string, unknown>;
export type SendingIdentityDnsCheckRun = Record<string, unknown>;
export type SendingIdentityDnsSummary = Record<string, unknown>;
export type SendingIdentityDnsProvisioningSession = Record<string, unknown>;
export type SendingIdentityProviderSummaryResponse = Record<string, unknown>;

export type SendingIdentityMutationInput = {
  clientId: string;
  domainType: "SENDING_SUBDOMAIN" | "REPLY_PARSE_SUBDOMAIN";
  domainName: string;
  fromName: string;
  fromEmail: string;
  provider: string;
  status?: "PROVISIONING" | "AUTHENTICATED" | "WARMING" | "ACTIVE" | "PAUSED" | "FAILED";
  spfStatus?: boolean;
  dkimStatus?: boolean;
  dmarcStatus?: boolean;
  unsubscribeMode?: string;
  complaintThreshold?: number;
  bounceThreshold?: number;
  dailySafeSendCap?: number;
  warmupState?: "NOT_STARTED" | "WARMING" | "WARMED";
  reputationStatus?: "NORMAL" | "WARNING" | "CRITICAL";
};

export function createSendingIdentitiesApi(request: ApiRequest) {
  return {
    listIdentities() {
      return request<SendingIdentityRecord[]>("/sending-identities");
    },
    list() {
      return request<SendingIdentityRecord[]>("/sending-identities");
    },
    getIdentity(identityId: string) {
      return request<SendingIdentityRecord>(`/sending-identities/${identityId}`);
    },
    get(identityId: string) {
      return request<SendingIdentityRecord>(`/sending-identities/${identityId}`);
    },
    createIdentity(input: SendingIdentityMutationInput) {
      return request<SendingIdentityRecord>("/sending-identities", {
        method: "POST",
        body: input
      });
    },
    updateIdentity(identityId: string, input: Partial<SendingIdentityMutationInput>) {
      return request<SendingIdentityRecord>(`/sending-identities/${identityId}`, {
        method: "PATCH",
        body: input
      });
    },
    deleteIdentity(identityId: string) {
      return request<Record<string, unknown>>(`/sending-identities/${identityId}`, {
        method: "DELETE"
      });
    },
    activate(identityId: string, input?: { breakGlassReason?: string }) {
      return request<SendingIdentityRecord>(`/sending-identities/${identityId}/activate`, {
        method: "POST",
        body: input ?? {}
      });
    },
    pause(identityId: string) {
      return request<SendingIdentityRecord>(`/sending-identities/${identityId}/pause`, {
        method: "POST"
      });
    },
    fail(identityId: string) {
      return request<SendingIdentityRecord>(`/sending-identities/${identityId}/fail`, {
        method: "POST"
      });
    },
    setAuthStatus(identityId: string, input: { spfStatus?: boolean; dkimStatus?: boolean; dmarcStatus?: boolean }) {
      return request<SendingIdentityRecord>(`/sending-identities/${identityId}/auth-status`, {
        method: "POST",
        body: input
      });
    },
    setWarmupState(
      identityId: string,
      input: {
        warmupState?: "NOT_STARTED" | "WARMING" | "WARMED";
        dailySafeSendCap?: number;
        reputationStatus?: "NORMAL" | "WARNING" | "CRITICAL";
      }
    ) {
      return request<SendingIdentityRecord>(`/sending-identities/${identityId}/warmup-state`, {
        method: "POST",
        body: input
      });
    },
    getDnsRecords(identityId: string) {
      return request<{ identityId: string; records: SendingIdentityDnsRecord[]; summary: SendingIdentityDnsSummary }>(
        `/sending-identities/${identityId}/dns/records`
      );
    },
    getDnsCheckRuns(identityId: string) {
      return request<{ identityId: string; runs: SendingIdentityDnsCheckRun[]; summary: SendingIdentityDnsSummary }>(
        `/sending-identities/${identityId}/dns/check-runs`
      );
    },
    getDnsSummary(identityId: string) {
      return request<SendingIdentityDnsSummary>(`/sending-identities/${identityId}/dns/summary`);
    },
    provisionDns(identityId: string, input?: { idempotencyKey?: string }) {
      return request<Record<string, unknown>>(`/sending-identities/${identityId}/dns/provision`, {
        method: "POST",
        body: input ?? {}
      });
    },
    verifyDns(identityId: string, input?: { idempotencyKey?: string; correlationId?: string; force?: boolean }) {
      return request<Record<string, unknown>>(`/sending-identities/${identityId}/dns/verify`, {
        method: "POST",
        body: input ?? {}
      });
    },
    getDnsProvisioningSession(identityId: string) {
      return request<SendingIdentityDnsProvisioningSession | null>(
        `/sending-identities/${identityId}/dns/provisioning-session`
      );
    },
    getProviderSummary(identityId: string) {
      return request<SendingIdentityProviderSummaryResponse>(`/sending-identities/${identityId}/provider/summary`);
    },
    provisionProviderSendgrid(identityId: string, input?: { idempotencyKey?: string }) {
      return request<Record<string, unknown>>(`/sending-identities/${identityId}/provider/sendgrid/provision`, {
        method: "POST",
        body: input ?? {}
      });
    },
    syncProviderSendgrid(identityId: string, input?: { idempotencyKey?: string }) {
      return request<Record<string, unknown>>(`/sending-identities/${identityId}/provider/sendgrid/sync`, {
        method: "POST",
        body: input ?? {}
      });
    },
    linkExistingProviderSendgrid(identityId: string, input: { providerExternalId: string; idempotencyKey?: string }) {
      return request<Record<string, unknown>>(`/sending-identities/${identityId}/provider/sendgrid/link-existing`, {
        method: "POST",
        body: input
      });
    }
  };
}

