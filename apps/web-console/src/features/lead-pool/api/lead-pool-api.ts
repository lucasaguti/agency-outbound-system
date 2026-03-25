import type { ApiRequest } from "@/lib/api-client";

export type LeadPoolSnapshotRecord = Record<string, unknown>;

export function createLeadPoolApi(request: ApiRequest) {
  return {
    list(input?: {
      campaignId?: string;
      clientId?: string;
      warningStatus?: "NORMAL" | "WATCH" | "CONSTRAINED" | "EXHAUSTED";
      limit?: number;
    }) {
      const query = new URLSearchParams();
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (input?.clientId) query.set("clientId", input.clientId);
      if (input?.warningStatus) query.set("warningStatus", input.warningStatus);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<LeadPoolSnapshotRecord[]>(`/lead-pool${suffix ? `?${suffix}` : ""}`);
    },
    get(snapshotId: string) {
      return request<LeadPoolSnapshotRecord>(`/lead-pool/${snapshotId}`);
    }
  };
}

