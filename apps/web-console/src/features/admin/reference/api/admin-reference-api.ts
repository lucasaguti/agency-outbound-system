import type { ApiRequest } from "@/lib/api-client";
import type { AdminAdapterRecord, ClientProfileAdapter } from "@/features/admin/shared/api/admin-adapter-types";
import { normalizeClientProfileRecord } from "@/features/admin/shared/api/client-profile-normalizer";

export type ReferenceRecord = AdminAdapterRecord;

export function createAdminReferenceApi(request: ApiRequest) {
  return {
    listClients() {
      return request<ReferenceRecord[]>("/clients");
    },
    listClientProfiles(clientId: string) {
      return request<AdminAdapterRecord[]>(`/client-profiles/client/${clientId}`).then((rows): ClientProfileAdapter[] =>
        rows.map(normalizeClientProfileRecord)
      );
    }
  };
}

