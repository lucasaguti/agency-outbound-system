import type { ApiRequest } from "@/lib/api-client";

export type ReportRecord = Record<string, unknown>;
export type ReportExportRecord = {
  filename: string;
  contentType: string;
  content: string;
};

export function createReportsApi(request: ApiRequest) {
  return {
    list(input?: { clientId?: string; limit?: number }) {
      const query = new URLSearchParams();
      if (input?.clientId) query.set("clientId", input.clientId);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<ReportRecord[]>(`/reports${suffix ? `?${suffix}` : ""}`);
    },
    get(reportId: string) {
      return request<ReportRecord>(`/reports/${reportId}`);
    },
    exportCsv(reportId: string) {
      return request<ReportExportRecord>(`/reports/${reportId}/export.csv`);
    },
    getClientOverview(clientId: string) {
      return request<ReportRecord>(`/reports/client/${clientId}/overview`);
    },
    getCampaignHandoffs(campaignId: string, limit?: number) {
      const suffix = typeof limit === "number" ? `?limit=${encodeURIComponent(String(limit))}` : "";
      return request<ReportRecord[]>(`/reports/campaign/${campaignId}/handoffs${suffix}`);
    }
  };
}

