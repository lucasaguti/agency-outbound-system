"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { StatusBadge } from "@/components/data-ops/status-badge";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asNumber, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createLeadPoolApi } from "@/features/lead-pool/api/lead-pool-api";
import { useApi } from "@/providers/api-provider";

type WarningFilter = "" | "NORMAL" | "WATCH" | "CONSTRAINED" | "EXHAUSTED";

export function LeadPoolListScreen({ basePath }: { basePath: "/operator/lead-pool" | "/admin/lead-pool" }) {
  const api = useApi();
  const leadPoolApi = useMemo(() => createLeadPoolApi(api), [api]);

  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [campaignId, setCampaignId] = useState("");
  const [clientId, setClientId] = useState("");
  const [warningStatus, setWarningStatus] = useState<WarningFilter>("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(
        await leadPoolApi.list({
          campaignId: campaignId || undefined,
          clientId: clientId || undefined,
          warningStatus: warningStatus || undefined,
          limit: 100
        })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load lead-pool snapshots");
    } finally {
      setLoading(false);
    }
  }, [leadPoolApi, campaignId, clientId, warningStatus]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Lead-pool snapshots</h1>
        <p style={{ marginTop: 6, marginBottom: 0 }}>Inspect exhaustion signals, cooldown pressure, and remaining reachable pool.</p>
      </header>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>
          Campaign ID
          <br />
          <input value={campaignId} onChange={(e) => setCampaignId(e.target.value)} placeholder="optional" />
        </label>
        <label>
          Client ID
          <br />
          <input value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="optional" />
        </label>
        <label>
          Warning status
          <br />
          <select value={warningStatus} onChange={(e) => setWarningStatus(e.target.value as WarningFilter)}>
            <option value="">all</option>
            <option value="NORMAL">normal</option>
            <option value="WATCH">watch</option>
            <option value="CONSTRAINED">constrained</option>
            <option value="EXHAUSTED">exhausted</option>
          </select>
        </label>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? "Loading…" : "Apply filters"}
        </button>
      </div>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading lead-pool snapshots…</p> : null}

      {!loading && rows.length === 0 ? (
        <EmptyStatePanel title="No snapshots" description="No lead-pool snapshots matched the selected filters." />
      ) : null}

      {!loading && rows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1200 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Campaign</th>
                <th style={{ textAlign: "left", padding: 8 }}>Captured at</th>
                <th style={{ textAlign: "left", padding: 8 }}>Est. accounts</th>
                <th style={{ textAlign: "left", padding: 8 }}>Accounts contacted</th>
                <th style={{ textAlign: "left", padding: 8 }}>Accounts remaining</th>
                <th style={{ textAlign: "left", padding: 8 }}>Contacts contacted</th>
                <th style={{ textAlign: "left", padding: 8 }}>Contacts remaining</th>
                <th style={{ textAlign: "left", padding: 8 }}>Cooldown count</th>
                <th style={{ textAlign: "left", padding: 8 }}>Warning</th>
                <th style={{ textAlign: "left", padding: 8 }}>Reply saturation</th>
                <th style={{ textAlign: "left", padding: 8 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const campaign = asObject(row.campaign);
                return (
                  <tr key={asString(row.id, `snapshot-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{asString(campaign.campaignName, asString(row.campaignId))}</td>
                    <td style={{ padding: 8 }}>{isoOrDash(row.capturedAt)}</td>
                    <td style={{ padding: 8 }}>{asString(String(row.estimatedTotalAccountsInScope ?? "—"))}</td>
                    <td style={{ padding: 8 }}>{asNumber(row.accountsContactedCount)}</td>
                    <td style={{ padding: 8 }}>{asString(String(row.accountsRemainingEstimate ?? "—"))}</td>
                    <td style={{ padding: 8 }}>{asNumber(row.contactsContactedCount)}</td>
                    <td style={{ padding: 8 }}>{asNumber(row.contactsRemainingEstimate)}</td>
                    <td style={{ padding: 8 }}>{asNumber(row.cooldownPopulationCount)}</td>
                    <td style={{ padding: 8 }}>
                      <StatusBadge status={asString(row.warningStatus, "unknown")} />
                    </td>
                    <td style={{ padding: 8 }}>{asString(String(row.replySaturationIndicator))}</td>
                    <td style={{ padding: 8 }}>
                      <Link href={`${basePath}/${asString(row.id, "")}`}>Open</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

