"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asString } from "@/features/client/shared/value-utils";
import { createReportsApi } from "@/features/reports/api/reports-api";
import { useApi } from "@/providers/api-provider";
import { useSession } from "@/providers/session-provider";

type ReportRecord = Record<string, unknown>;

export function ClientReportsListScreen() {
  const { session } = useSession();
  const api = useApi();
  const reportsApi = useMemo(() => createReportsApi(api), [api]);

  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!session?.clientId) {
        throw new Error("Client context missing. Please log in again.");
      }
      setReports(await reportsApi.list({ clientId: session.clientId, limit: 50 }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load reports");
    } finally {
      setLoading(false);
    }
  }, [reportsApi, session?.clientId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>Weekly reports</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>Monday–Sunday report windows for your tenant.</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading reports…</p> : null}
      {!loading && reports.length === 0 ? <p>No reports available yet.</p> : null}

      {!loading && reports.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Period</th>
                <th style={{ textAlign: "left", padding: 8 }}>Generated</th>
                <th style={{ textAlign: "left", padding: 8 }}>Delivery status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Artifact availability</th>
                <th style={{ textAlign: "left", padding: 8 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {asArray(reports).map((report, index) => (
                <tr key={asString(report.id, `report-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                  <td style={{ padding: 8 }}>
                    {asString(report.reportingPeriodStart)} → {asString(report.reportingPeriodEnd)}
                  </td>
                  <td style={{ padding: 8 }}>{asString(report.generatedAt, asString(report.createdAt))}</td>
                  <td style={{ padding: 8 }}>{asString(report.deliveryStatus)}</td>
                  <td style={{ padding: 8 }}>{report.artifactUrl ? "Available" : "Unavailable / on-demand"}</td>
                  <td style={{ padding: 8 }}>
                    <Link href={`/client/reports/${asString(report.id, "")}`}>View report</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

