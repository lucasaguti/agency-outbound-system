import type { ApiRequest } from "@/lib/api-client";

export type SuppressionRecord = Record<string, unknown>;

export type SuppressionScope = "GLOBAL" | "CLIENT" | "CAMPAIGN";
export type SuppressionReason =
  | "HARD_BOUNCE"
  | "SPAM_COMPLAINT"
  | "DO_NOT_CONTACT"
  | "UNSUBSCRIBE"
  | "EXISTING_CUSTOMER"
  | "DUPLICATE"
  | "EXCLUDED_ACCOUNT"
  | "COOLDOWN"
  | "LEGAL_REQUEST"
  | "INVALID_EMAIL";

export type CreateSuppressionInput = {
  scope: SuppressionScope;
  reason: SuppressionReason;
  clientId?: string;
  campaignId?: string;
  contactId?: string;
  email?: string;
  cooldownEndsAt?: string;
  sourceCampaignId?: string;
  sourceThreadId?: string;
};

export type UpdateSuppressionInput = {
  reason?: SuppressionReason;
  activeFlag?: boolean;
  cooldownEndsAt?: string | null;
  sourceCampaignId?: string;
  sourceThreadId?: string;
};

function toQuery(input?: Record<string, string | undefined>): string {
  if (!input) return "";
  const params = new URLSearchParams();
  Object.entries(input).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, value);
  });
  const q = params.toString();
  return q ? `?${q}` : "";
}

export function createSuppressionsApi(request: ApiRequest) {
  return {
    list(input?: {
      scope?: string;
      clientId?: string;
      campaignId?: string;
      contactId?: string;
      email?: string;
      activeFlag?: string;
    }) {
      return request<SuppressionRecord[]>(`/suppressions${toQuery(input)}`);
    },
    get(suppressionId: string) {
      return request<SuppressionRecord>(`/suppressions/${suppressionId}`);
    },
    create(input: CreateSuppressionInput) {
      return request<SuppressionRecord>("/suppressions", {
        method: "POST",
        body: input
      });
    },
    update(suppressionId: string, input: UpdateSuppressionInput) {
      return request<SuppressionRecord>(`/suppressions/${suppressionId}`, {
        method: "PATCH",
        body: input
      });
    },
    clear(suppressionId: string, input?: { reason?: string }) {
      return request<SuppressionRecord>(`/suppressions/${suppressionId}/clear`, {
        method: "POST",
        body: input ?? {}
      });
    },
    delete(suppressionId: string) {
      return request<Record<string, unknown>>(`/suppressions/${suppressionId}`, {
        method: "DELETE"
      });
    }
  };
}

