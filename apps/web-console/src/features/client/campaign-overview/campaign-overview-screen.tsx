"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asObject, asString } from "@/features/client/shared/value-utils";
import { createReportsApi } from "@/features/reports/api/reports-api";
import { useApi } from "@/providers/api-provider";
import { useSession } from "@/providers/session-provider";

type ReportOverview = Record<string, unknown>;

export function CampaignOverviewScreen() {
  const { session } = useSession();
  const api = useApi();
  const reportsApi = useMemo(() => createReportsApi(api), [api]);

  const [overview, setOverview] = useState<ReportOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!session?.clientId) {
        throw new Error("Client context missing. Please log in again.");
      }
      const next = await reportsApi.getClientOverview(session.clientId);
      setOverview(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load campaign overview");
    } finally {
      setLoading(false);
    }
  }, [reportsApi, session?.clientId]);

  useEffect(() => {
    void load();
  }, [load]);

  const latestReport = asObject(overview?.latestReport);
  const campaigns = asArray(overview?.activeCampaigns);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>Campaign overview</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>Status and recent activity for your campaigns only.</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading overview…</p> : null}

      {!loading ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
          <h2 style={{ marginTop: 0 }}>Latest report context</h2>
          {Object.keys(latestReport).length === 0 ? (
            <p>No weekly report has been generated yet.</p>
          ) : (
            <div style={{ display: "grid", gap: 4 }}>
              <div>reportId: {asString(latestReport.id)}</div>
              <div>periodStart: {asString(latestReport.reportingPeriodStart)}</div>
              <div>periodEnd: {asString(latestReport.reportingPeriodEnd)}</div>
              <div>generatedAt: {asString(latestReport.generatedAt, asString(latestReport.createdAt))}</div>
              <div>deliveryStatus: {asString(latestReport.deliveryStatus)}</div>
              <div>
                <Link href={`/client/reports/${asString(latestReport.id, "")}`}>Open report detail</Link>
              </div>
            </div>
          )}
        </article>
      ) : null}

      {!loading && campaigns.length === 0 ? <p>No active or approved campaigns currently visible.</p> : null}

      {!loading && campaigns.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Campaign</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Lead pool warning</th>
                <th style={{ textAlign: "left", padding: 8 }}>Last updated</th>
                <th style={{ textAlign: "left", padding: 8 }}>References</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((campaign, index) => (
                <tr key={asString(campaign.id, `campaign-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                  <td style={{ padding: 8 }}>{asString(campaign.campaignName)}</td>
                  <td style={{ padding: 8 }}>{asString(campaign.status)}</td>
                  <td style={{ padding: 8 }}>{asString(campaign.leadPoolWarningStatus, "NORMAL")}</td>
                  <td style={{ padding: 8 }}>{asString(campaign.updatedAt)}</td>
                  <td style={{ padding: 8 }}>
                    <div>campaignId:{asString(campaign.id)}</div>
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

