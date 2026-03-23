import type { ApiRequest } from "@/lib/api-client";

export type SendingIdentityRecord = Record<string, unknown>;

export function createSendingIdentitiesApi(request: ApiRequest) {
  return {
    list() {
      return request<SendingIdentityRecord[]>("/sending-identities");
    },
    get(identityId: string) {
      return request<SendingIdentityRecord>(`/sending-identities/${identityId}`);
    },
    activate(identityId: string) {
      return request<SendingIdentityRecord>(`/sending-identities/${identityId}/activate`, {
        method: "POST"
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
    }
  };
}

