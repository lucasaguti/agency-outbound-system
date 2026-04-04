"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { ClientSummaryHero } from "@/features/client-portal/ClientSummaryHero";
import { loadClientReportsListView, type ClientReportRow } from "@/features/client-portal/client-reports-api";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { useApi } from "@/providers/api-provider";
import { useSession } from "@/providers/session-provider";

export function ClientReportsListScreen() {
  const { session } = useSession();
  const api = useApi();

  const [reports, setReports] = useState<ClientReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!session?.clientId) {
        throw new Error("Client context missing. Please log in again.");
      }
      setReports(await loadClientReportsListView(api, session.clientId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load reports");
    } finally {
      setLoading(false);
    }
  }, [api, session?.clientId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <ClientSummaryHero
        title="Weekly reports"
        subtitle="Summary-first reporting with clear status and downloadable artifacts."
        badge="Read-only report center"
      />

      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading reports…</p> : null}
      {!loading && reports.length === 0 ? (
        <EmptyStatePanel
          state="awaiting_first_run"
          title="No reports available yet"
          description="Weekly report records have not been published to this client workspace yet."
          whyNow="This page is read-only and reflects report pipeline output only after generation and delivery windows complete."
          whatChangesNext="After the first report cycle completes, entries appear automatically with summary and CSV availability."
        />
      ) : null}

      {!loading && reports.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Period</th>
                <th style={{ textAlign: "left", padding: 8 }}>Generated</th>
                <th style={{ textAlign: "left", padding: 8 }}>Summary status</th>
                <th style={{ textAlign: "left", padding: 8 }}>CSV availability</th>
                <th style={{ textAlign: "left", padding: 8 }}>Context</th>
                <th style={{ textAlign: "left", padding: 8 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => (
                <tr key={report.id} style={{ borderTop: "1px solid #f3f4f6" }}>
                  <td style={{ padding: 8 }}>{report.period}</td>
                  <td style={{ padding: 8 }}>{report.generatedAt}</td>
                  <td style={{ padding: 8 }}>{report.summaryStatus}</td>
                  <td style={{ padding: 8 }}>{report.csvAvailable ? "Available" : "Not yet available"}</td>
                  <td style={{ padding: 8 }}>{report.contextLabel}</td>
                  <td style={{ padding: 8 }}>
                    <Link href={`/client/reports/${report.id}`}>View report summary</Link>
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

