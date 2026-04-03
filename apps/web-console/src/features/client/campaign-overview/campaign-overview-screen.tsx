"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ClientSummaryHero } from "@/features/client-portal/ClientSummaryHero";
import { loadClientCampaignsView, type ClientCampaignRow } from "@/features/client-portal/client-campaigns-api";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { useApi } from "@/providers/api-provider";
import { useSession } from "@/providers/session-provider";

export function CampaignOverviewScreen() {
  const { session } = useSession();
  const api = useApi();

  const [rows, setRows] = useState<ClientCampaignRow[]>([]);
  const [summary, setSummary] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!session?.clientId) {
        throw new Error("Client context missing. Please log in again.");
      }
      const next = await loadClientCampaignsView(api, session.clientId);
      setRows(next.rows);
      setSummary(next.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load campaign overview");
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
        title="Campaign overview"
        subtitle="Status, recent movement, and report context for your visible campaigns."
        badge="Read-only campaign transparency"
      />

      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading overview…</p> : null}

      {!loading ? <p style={{ margin: 0, color: "#4b5563" }}>{summary}</p> : null}

      {!loading && rows.length === 0 ? <p>No active or approved campaigns currently visible.</p> : null}

      {!loading && rows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Campaign</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Active window</th>
                <th style={{ textAlign: "left", padding: 8 }}>Recent activity</th>
                <th style={{ textAlign: "left", padding: 8 }}>Latest report</th>
                <th style={{ textAlign: "left", padding: 8 }}>Handoffs</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((campaign) => (
                <tr key={campaign.id} style={{ borderTop: "1px solid #f3f4f6" }}>
                  <td style={{ padding: 8 }}>{campaign.campaignName}</td>
                  <td style={{ padding: 8 }}>{campaign.status}</td>
                  <td style={{ padding: 8 }}>{campaign.activeWindow}</td>
                  <td style={{ padding: 8 }}>{campaign.recentActivity}</td>
                  <td style={{ padding: 8 }}>
                    <Link href={campaign.latestReportHref}>{campaign.latestReportLabel}</Link>
                  </td>
                  <td style={{ padding: 8 }}>{String(campaign.handoffCount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

