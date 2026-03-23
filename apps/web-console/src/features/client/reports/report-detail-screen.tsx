"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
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
  const [exportMeta, setExportMeta] = useState<ReportExportRecord | null>(null);
  const [artifactUnavailable, setArtifactUnavailable] = useState(false);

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
    setArtifactUnavailable(false);
    try {
      const payload = await reportsApi.exportCsv(reportId);
      if (!payload || typeof payload.content !== "string" || payload.content.length === 0) {
        setArtifactUnavailable(true);
        return;
      }
      setExportMeta(payload);
      downloadCsv(payload);
      setNotice(`CSV download started: ${payload.filename}`);
    } catch (err) {
      setArtifactUnavailable(true);
      setError(err instanceof Error ? err.message : "Failed to retrieve CSV export");
    } finally {
      setDownloading(false);
    }
  }

  const summary = asObject(report?.summarySnapshot);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Report detail</h1>
        <small>
          reportId: {reportId} · <Link href="/client/reports">Back to reports</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading report…</p> : null}

      {!loading && report ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 4 }}>
            <h2 style={{ marginTop: 0 }}>Report metadata</h2>
            <div>periodStart: {asString(report.reportingPeriodStart)}</div>
            <div>periodEnd: {asString(report.reportingPeriodEnd)}</div>
            <div>generatedAt: {asString(report.generatedAt, asString(report.createdAt))}</div>
            <div>deliveryStatus: {asString(report.deliveryStatus)}</div>
            <div>scope: {asString(report.scope)}</div>
            <div>artifactUrl: {asString(report.artifactUrl, "not provided")}</div>
            <button type="button" disabled={downloading} onClick={() => void onDownloadCsv()}>
              {downloading ? "Preparing download…" : "Download CSV"}
            </button>
            {artifactUnavailable ? (
              <p style={{ margin: 0, color: "#92400e" }}>
                CSV artifact is currently unavailable. Try again later or contact support.
              </p>
            ) : null}
          </article>

          {exportMeta ? (
            <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 4 }}>
              <h2 style={{ marginTop: 0 }}>Last export retrieval</h2>
              <div>filename: {asString(exportMeta.filename)}</div>
              <div>contentType: {asString(exportMeta.contentType)}</div>
              <div>bytes: {String(exportMeta.content.length)}</div>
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

