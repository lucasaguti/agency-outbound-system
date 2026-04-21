import type { ApiRequest } from "@/lib/api-client";
import { normalizeClientProfileRecord } from "@/features/admin/shared/api/client-profile-normalizer";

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

function normalizeClientOnboardingRecord(record: ClientOnboardingRecord): ClientOnboardingRecord {
  const activeProfile = record.activeProfile;
  const dependencySummaries =
    record.dependencySummaries && typeof record.dependencySummaries === "object"
      ? (record.dependencySummaries as Record<string, unknown>)
      : null;
  const dependencyProfile =
    dependencySummaries?.profile && typeof dependencySummaries.profile === "object"
      ? (dependencySummaries.profile as Record<string, unknown>)
      : null;
  const dependencyActiveProfile =
    dependencyProfile?.activeProfile && typeof dependencyProfile.activeProfile === "object"
      ? (dependencyProfile.activeProfile as Record<string, unknown>)
      : null;

  return {
    ...record,
    activeProfile:
      activeProfile && typeof activeProfile === "object"
        ? normalizeClientProfileRecord(activeProfile as Record<string, unknown>)
        : activeProfile,
    dependencySummaries: dependencySummaries
      ? {
          ...dependencySummaries,
          profile: dependencyProfile
            ? {
                ...dependencyProfile,
                activeProfile: dependencyActiveProfile
                  ? normalizeClientProfileRecord(dependencyActiveProfile)
                  : dependencyProfile.activeProfile
              }
            : dependencySummaries.profile
        }
      : record.dependencySummaries
  };
}

export function createClientsApi(request: ApiRequest) {
  return {
    list(input?: { includeInactive?: boolean }) {
      const query = input?.includeInactive ? "?includeInactive=true" : "";
      return request<ClientRecord[]>(`/clients${query}`);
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
      return request<ClientOnboardingRecord>(`/clients/${clientId}/onboarding`).then(normalizeClientOnboardingRecord);
    },
    refreshOnboarding(clientId: string) {
      return request<ClientOnboardingRecord>(`/clients/${clientId}/onboarding/refresh`, {
        method: "POST"
      }).then(normalizeClientOnboardingRecord);
    },
    archive(clientId: string) {
      return request<ClientRecord>(`/clients/${clientId}/archive`, {
        method: "POST"
      });
    },
    getDependencyImpact(clientId: string) {
      return request<Record<string, unknown>>(`/clients/${clientId}/dependency-impact`);
    },
    delete(clientId: string) {
      return request<Record<string, unknown>>(`/clients/${clientId}`, {
        method: "DELETE"
      });
    }
  };
}

