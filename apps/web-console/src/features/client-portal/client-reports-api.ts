import { createReportsApi } from "@/features/reports/api/reports-api";
import { asArray, asObject, asString } from "@/features/client/shared/value-utils";
import type { ApiRequest } from "@/lib/api-client";

export type ClientReportRow = {
  id: string;
  period: string;
  generatedAt: string;
  summaryStatus: string;
  csvAvailable: boolean;
  contextLabel: string;
};

export type ClientReportStory = {
  id: string;
  periodLabel: string;
  generatedAt: string;
  deliveryStatus: string;
  scopeLabel: string;
  shortNarrative: string;
  highlights: string[];
  campaignBreakdown: Array<{ label: string; value: string }>;
  artifactAvailable: boolean;
};

export async function loadClientReportsListView(request: ApiRequest, clientId: string): Promise<ClientReportRow[]> {
  const reportsApi = createReportsApi(request);
  const reports = await reportsApi.list({ clientId, limit: 50 });
  return reports.map((report, index) => ({
    id: asString(report.id, `report-${index}`),
    period: `${asString(report.reportingPeriodStart, "n/a")} → ${asString(report.reportingPeriodEnd, "n/a")}`,
    generatedAt: asString(report.generatedAt, asString(report.createdAt, "n/a")),
    summaryStatus: asString(report.deliveryStatus, "UNKNOWN"),
    csvAvailable: Boolean(report.artifactUrl),
    contextLabel: asString(report.scope, "Client-wide")
  }));
}

export function buildClientReportStory(report: Record<string, unknown>): ClientReportStory {
  const summarySnapshot = asObject(report.summarySnapshot);
  const campaigns = asArray(summarySnapshot.campaigns);
  const deliveryStatus = asString(report.deliveryStatus, "UNKNOWN");
  const artifactAvailable = Boolean(report.artifactUrl);

  const highlights = [
    deliveryStatus === "DELIVERED" ? "This report is fully delivered and ready for review." : "This report is still processing or partially delivered.",
    artifactAvailable ? "CSV export is currently available." : "CSV export is not yet available."
  ];

  if (campaigns.length > 0) {
    highlights.push(`${campaigns.length} campaign summary record(s) are included in this reporting window.`);
  }

  return {
    id: asString(report.id, "report"),
    periodLabel: `${asString(report.reportingPeriodStart, "n/a")} → ${asString(report.reportingPeriodEnd, "n/a")}`,
    generatedAt: asString(report.generatedAt, asString(report.createdAt, "n/a")),
    deliveryStatus,
    scopeLabel: asString(report.scope, "Client-wide"),
    shortNarrative:
      deliveryStatus === "DELIVERED"
        ? "This reporting window has been finalized. Start with the highlights below, then export details if needed."
        : "This reporting window is still converging. Review the current summary, then retry export later.",
    highlights,
    campaignBreakdown: campaigns.slice(0, 6).map((campaign, index) => ({
      label: asString(campaign.campaignName, `Campaign ${index + 1}`),
      value: `Status ${asString(campaign.status, "unknown")}`
    })),
    artifactAvailable
  };
}

