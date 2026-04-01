import type { ApiRequest } from "@/lib/api-client";

export type ClientRecord = Record<string, unknown>;
export type ClientOnboardingRecord = Record<string, unknown>;

export type ClientStatus = "ONBOARDING" | "ACTIVE" | "PAUSED" | "INACTIVE";
export type CommercialModelType = "BASE_PLUS_HANDOFF" | "PILOT" | "FIXED_FEE";

export type ClientMutationInput = {
  legalName: string;
  displayName: string;
  status?: ClientStatus;
  industryPlaybookId?: string;
  primaryContactName: string;
  primaryContactEmail: string;
  commercialModelType?: CommercialModelType;
  estimatedMonthlyContractValue?: number;
};

export function createClientsApi(request: ApiRequest) {
  return {
    list() {
      return request<ClientRecord[]>("/clients");
    },
    get(clientId: string) {
      return request<ClientRecord>(`/clients/${clientId}`);
    },
    create(input: ClientMutationInput) {
      return request<ClientRecord>("/clients", {
        method: "POST",
        body: input
      });
    },
    update(clientId: string, input: Partial<ClientMutationInput>) {
      return request<ClientRecord>(`/clients/${clientId}`, {
        method: "PATCH",
        body: input
      });
    },
    getOnboarding(clientId: string) {
      return request<ClientOnboardingRecord>(`/clients/${clientId}/onboarding`);
    },
    refreshOnboarding(clientId: string) {
      return request<ClientOnboardingRecord>(`/clients/${clientId}/onboarding/refresh`, {
        method: "POST"
      });
    }
  };
}

