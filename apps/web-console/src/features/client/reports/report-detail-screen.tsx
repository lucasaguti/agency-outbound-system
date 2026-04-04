"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { ClientSummaryHero } from "@/features/client-portal/ClientSummaryHero";
import { buildClientReportStory } from "@/features/client-portal/client-reports-api";
import { DependencyListCard } from "@/components/detail/DependencyListCard";
import { DetailPageHeader } from "@/components/detail/DetailPageHeader";
import { NextActionPanel } from "@/components/detail/NextActionPanel";
import { RelatedObjectsPanel } from "@/components/detail/RelatedObjectsPanel";
import { StatusFieldGrid } from "@/components/detail/StatusFieldGrid";
import { EvidenceReferenceList } from "@/components/observability/evidence-reference-list";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asObject, asString } from "@/features/client/shared/value-utils";
import { createReportsApi, type ReportExportRecord } from "@/features/reports/api/reports-api";
import { useApi } from "@/providers/api-provider";

type ReportRecord = Record<string, unknown>;

function downloadCsv(payload: ReportExportRecord): void {
  const blob = new Blob([payload.content], { type: payload.contentType || "text/csv" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = payload.filename || "weekly-report.csv";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function ClientReportDetailScreen({ reportId }: { reportId: string }) {
  const api = useApi();
  const reportsApi = useMemo(() => createReportsApi(api), [api]);

  const [report, setReport] = useState<ReportRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [guidance, setGuidance] = useState<string | null>(null);
  const [exportMeta, setExportMeta] = useState<ReportExportRecord | null>(null);
  const [artifactUnavailable, setArtifactUnavailable] = useState(false);
  const [evidence, setEvidence] = useState<MutationEvidence | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setReport(await reportsApi.get(reportId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load report detail");
    } finally {
      setLoading(false);
    }
  }, [reportId, reportsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onDownloadCsv() {
    if (downloading) return;
    setDownloading(true);
    setError(null);
    setNotice(null);
    setGuidance(null);
    setEvidence(null);
    setArtifactUnavailable(false);
    try {
      const payload = await reportsApi.exportCsv(reportId);
      if (!payload || typeof payload.content !== "string" || payload.content.length === 0) {
        setArtifactUnavailable(true);
        setGuidance("Export is not ready yet. Retry shortly while report generation catches up.");
        return;
      }
      setExportMeta(payload);
      downloadCsv(payload);
      setNotice(`CSV download started: ${payload.filename}`);
      setGuidance("Download is client-safe visibility only. If content appears stale, retry after report regeneration.");
      setEvidence(getMutationEvidence(payload));
    } catch (err) {
      setArtifactUnavailable(true);
      setError(err instanceof Error ? err.message : "Failed to retrieve CSV export");
      setGuidance("Export dependency may be degraded. Retry later or contact support with request evidence.");
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setDownloading(false);
    }
  }

  const summary = asObject(report?.summarySnapshot);
  const story = report ? buildClientReportStory(report) : null;

  const reportStatus = asString(report?.deliveryStatus, "UNKNOWN");
  const nextAction =
    reportStatus === "DELIVERED"
      ? {
          label: "Review campaign progress",
          reason: "Report is delivered and ready for campaign-level review.",
          href: "/client/campaigns",
          blocked: false
        }
      : {
          label: "Retry CSV export",
          reason: "Delivery/export artifacts may still be processing.",
          href: "#report-export",
          blocked: artifactUnavailable,
          blockers: artifactUnavailable ? ["CSV artifact currently unavailable"] : []
        };

  const relatedObjects = [
    {
      type: "Client reports",
      label: "Report history",
      href: "/client/reports",
      status: "Related reports"
    },
    {
      type: "Campaign overview",
      label: "Campaign status summary",
      href: "/client/campaigns",
      status: "Performance context"
    }
  ];

  const dependencyItems = [
    {
      id: "delivery-status",
      label: "Delivery status",
      status: reportStatus === "DELIVERED" ? ("ok" as const) : ("warn" as const),
      details: reportStatus,
      href: "#report-export"
    },
    {
      id: "artifact",
      label: "CSV artifact",
      status: artifactUnavailable ? ("blocked" as const) : ("ok" as const),
      details: artifactUnavailable ? "Artifact unavailable" : "Artifact retrieval available",
      href: "#report-export"
    }
  ];

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <ClientSummaryHero
        title="Report summary"
        subtitle="Story-first reporting with highlights first and exports second."
        badge="Read-only report detail"
      />

      <DetailPageHeader
        title={`Report ${reportId}`}
        objectLabel="Report"
        statuses={[reportStatus, `scope:${asString(report?.scope, "n/a")}`]}
        parentContext={[{ label: "reportId", value: reportId, href: "/client/reports" }]}
        primaryAction={<Link href="#report-export">Export CSV</Link>}
        secondaryActions={<Link href="/client/reports">Back to reports</Link>}
        metadata={[
          { label: "Period start", value: asString(report?.reportingPeriodStart, "n/a") },
          { label: "Period end", value: asString(report?.reportingPeriodEnd, "n/a") },
          { label: "Generated", value: asString(report?.generatedAt, asString(report?.createdAt, "n/a")) }
        ]}
      />

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} guidance={guidance} evidence={evidence} />
      {loading ? <p>Loading report…</p> : null}
      {!loading && !report ? (
        <EmptyStatePanel
          state="no_data_yet"
          title="Report detail is not currently available"
          description="The selected report is not visible on this client surface at the moment."
          whyNow="Report delivery and visibility can lag generation, or the report may be outside current access scope."
          whatChangesNext="When the report is visible, summary, highlights, and export controls populate automatically."
        />
      ) : null}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
        <NextActionPanel primary={nextAction} emptyLabel="No immediate next action available." />
        <RelatedObjectsPanel title="Related objects" items={relatedObjects} emptyLabel="No related objects available." />
        <DependencyListCard title="Dependencies" items={dependencyItems} emptyLabel="No dependency records." />
      </div>

      {!loading && report ? (
        <>
          {story ? (
            <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8, background: "#ffffff" }}>
              <h2 style={{ marginTop: 0 }}>Top summary</h2>
              <div>Reporting period: {story.periodLabel}</div>
              <div>Generated: {story.generatedAt}</div>
              <div>Scope: {story.scopeLabel}</div>
              <p style={{ margin: 0, color: "#4b5563" }}>{story.shortNarrative}</p>
            </article>
          ) : (
            <EmptyStatePanel
              state="awaiting_first_run"
              title="Summary narrative pending"
              description="Narrative-friendly summary content is not available yet for this report."
              whyNow="Structured report metadata may arrive before narrative synthesis is finalized."
              whatChangesNext="Refresh after generation/delivery completion to view top summary and highlights."
            />
          )}

          {story ? (
            <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8, background: "#ffffff" }}>
              <h2 style={{ marginTop: 0 }}>Highlights</h2>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {story.highlights.map((item, index) => (
                  <li key={`highlight-${index}`}>{item}</li>
                ))}
              </ul>
            </article>
          ) : null}

          {story && story.campaignBreakdown.length > 0 ? (
            <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8, background: "#ffffff" }}>
              <h2 style={{ marginTop: 0 }}>Campaign breakdown</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 8 }}>
                {story.campaignBreakdown.map((item, index) => (
                  <article key={`campaign-breakdown-${index}`} style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 8 }}>
                    <strong>{item.label}</strong>
                    <div>{item.value}</div>
                  </article>
                ))}
              </div>
            </article>
          ) : null}

          <article id="report-export" style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Report metadata</h2>
            <StatusFieldGrid
              fields={[
                { label: "periodStart", value: asString(report.reportingPeriodStart) },
                { label: "periodEnd", value: asString(report.reportingPeriodEnd) },
                { label: "generatedAt", value: asString(report.generatedAt, asString(report.createdAt)) },
                { label: "deliveryStatus", value: asString(report.deliveryStatus) },
                { label: "scope", value: asString(report.scope) },
                { label: "artifactUrl", value: asString(report.artifactUrl, "not provided") }
              ]}
            />
            <button type="button" disabled={downloading} onClick={() => void onDownloadCsv()}>
              {downloading ? "Preparing download…" : "Download CSV"}
            </button>
            {artifactUnavailable ? (
              <EmptyStatePanel
                state="degraded_dependency"
                title="CSV export dependency is not ready"
                description="CSV artifact is currently unavailable even though report metadata may be present."
                whyNow="Export processing and report summary publication can complete at different times."
                whatChangesNext="Retry export after processing catches up; this panel clears when artifact retrieval succeeds."
                nextSteps={[
                  "Retry download shortly.",
                  "Use summary view while export catches up.",
                  "Escalate with request/evidence references if delay persists."
                ]}
              />
            ) : null}
          </article>

          {exportMeta ? (
            <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 4 }}>
              <h2 style={{ marginTop: 0 }}>Last export retrieval</h2>
              <div>filename: {asString(exportMeta.filename)}</div>
              <div>contentType: {asString(exportMeta.contentType)}</div>
              <div>bytes: {String(exportMeta.content.length)}</div>
              <EvidenceReferenceList evidence={evidence} />
            </article>
          ) : null}

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 4 }}>
            <h2 style={{ marginTop: 0 }}>Summary snapshot preview</h2>
            <div>timezone: {asString(summary.timezone, "UTC")}</div>
            <div>generatedAt: {asString(summary.generatedAt, "n/a")}</div>
            <div>campaignCount: {String(Array.isArray(summary.campaigns) ? summary.campaigns.length : 0)}</div>
          </article>
        </>
      ) : null}
    </section>
  );
}

