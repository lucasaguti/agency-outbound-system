import type { ApiRequest } from "@/lib/api-client";

export type ClientProfileRecord = Record<string, unknown>;

export type ClientProfileMutationInput = {
  clientId: string;
  serviceGeographies?: string[];
  excludedGeographies?: string[];
  buyerRoleTargets?: string[];
  activeFlag?: boolean;
  replySlaMinutes?: number;
  allowedSendDays?: string[];
  allowedSendWindowStartLocal?: string;
  allowedSendWindowEndLocal?: string;
  campaignFreezeDefaultDays?: number;
  campaignFreezeDefaultMinSent?: number;
  maxNewContactsPerDay?: number;
  maxTouchesPerContact?: number;
  maxActiveThreads?: number;
  maxContactsPerAccountWindow?: number;
  cooldownDaysNoReply?: number;
  cooldownDaysClosedLost?: number;
  cooldownDaysDisqualified?: number;
  manualReviewThreshold?: number;
};

export function createClientProfilesApi(request: ApiRequest) {
  return {
    listByClient(clientId: string) {
      return request<ClientProfileRecord[]>(`/client-profiles/client/${clientId}`);
    },
    get(profileId: string) {
      return request<ClientProfileRecord>(`/client-profiles/${profileId}`);
    },
    create(input: ClientProfileMutationInput) {
      return request<ClientProfileRecord>("/client-profiles", {
        method: "POST",
        body: input
      });
    },
    update(profileId: string, input: Partial<ClientProfileMutationInput>) {
      return request<ClientProfileRecord>(`/client-profiles/${profileId}`, {
        method: "PATCH",
        body: input
      });
    },
    activate(profileId: string) {
      return request<ClientProfileRecord>(`/client-profiles/${profileId}/activate`, {
        method: "POST"
      });
    },
    delete(profileId: string) {
      return request<Record<string, unknown>>(`/client-profiles/${profileId}`, {
        method: "DELETE"
      });
    }
  };
}

