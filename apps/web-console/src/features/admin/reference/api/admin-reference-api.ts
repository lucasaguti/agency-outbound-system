import type { ApiRequest } from "@/lib/api-client";

export type ReferenceRecord = Record<string, unknown>;

export function createAdminReferenceApi(request: ApiRequest) {
  return {
    listClients() {
      return request<ReferenceRecord[]>("/clients");
    },
    listClientProfiles(clientId: string) {
      return request<ReferenceRecord[]>(`/client-profiles/client/${clientId}`);
    }
  };
}

