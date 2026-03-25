import type { ApiRequest } from "@/lib/api-client";

export type ContactRecord = Record<string, unknown>;

export function createContactsApi(request: ApiRequest) {
  return {
    list(input?: {
      clientId?: string;
      accountId?: string;
      buyerRole?: string;
      q?: string;
      limit?: number;
    }) {
      const query = new URLSearchParams();
      if (input?.clientId) query.set("clientId", input.clientId);
      if (input?.accountId) query.set("accountId", input.accountId);
      if (input?.buyerRole) query.set("buyerRole", input.buyerRole);
      if (input?.q) query.set("q", input.q);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<ContactRecord[]>(`/contacts${suffix ? `?${suffix}` : ""}`);
    },
    get(contactId: string) {
      return request<ContactRecord>(`/contacts/${contactId}`);
    }
  };
}

