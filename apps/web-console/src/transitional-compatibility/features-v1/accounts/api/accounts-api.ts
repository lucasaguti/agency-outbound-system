import type { ApiRequest } from "@/lib/api-client";

export type AccountRecord = Record<string, unknown>;

export function createAccountsApi(request: ApiRequest) {
  return {
    list(input?: {
      clientId?: string;
      q?: string;
      geography?: string;
      fitStatus?: string;
      limit?: number;
    }) {
      const query = new URLSearchParams();
      if (input?.clientId) query.set("clientId", input.clientId);
      if (input?.q) query.set("q", input.q);
      if (input?.geography) query.set("geography", input.geography);
      if (input?.fitStatus) query.set("fitStatus", input.fitStatus);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<AccountRecord[]>(`/accounts${suffix ? `?${suffix}` : ""}`);
    },
    get(accountId: string) {
      return request<AccountRecord>(`/accounts/${accountId}`);
    }
  };
}

