"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { StatusBadge } from "@/components/data-ops/status-badge";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asNumber, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createIngestionLlmAssistApi } from "@/features/ingestion-llm-assist/api/ingestion-llm-assist-api";
import { useApi } from "@/providers/api-provider";

export function SendableSummaryScreen() {
  const api = useApi();
  const summaryApi = useMemo(() => createIngestionLlmAssistApi(api), [api]);

  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [summary, setSummary] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [clientId, setClientId] = useState("");
  const [campaignId, setCampaignId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await summaryApi.listSendableSummary({
        clientId: clientId || undefined,
        campaignId: campaignId || undefined,
        limit: 200
      });
      setSummary(asObject(data.summary));
      setRows(asArray(data.contacts));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sendable summary");
    } finally {
      setLoading(false);
    }
  }, [campaignId, clientId, summaryApi]);

  useEffect(() => {
    void load();
  }, [load]);

  const byClient = asObject(summary.byClient);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Sendable candidate summary</h1>
        <p style={{ marginTop: 6, marginBottom: 0 }}>Final sendability visibility for enrollment-readiness handoff.</p>
      </header>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>
          Client ID
          <br />
          <input value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="optional" />
        </label>
        <label>
          Campaign ID
          <br />
          <input value={campaignId} onChange={(e) => setCampaignId(e.target.value)} placeholder="optional" />
        </label>
        <button type="button" onClick={() => void load()} disabled={loading}>{loading ? "Loading…" : "Apply filters"}</button>
      </div>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>Summary counters</h2>
        <p style={{ margin: "4px 0" }}>
          <strong>Total sendable contacts:</strong> {asNumber(summary.totalSendable, 0)}
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 8 }}>
          {Object.entries(byClient).map(([key, value]) => (
            <div key={key} style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 8 }}>
              <div style={{ fontSize: 12, color: "#64748b" }}>{key}</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{asNumber(value, 0)}</div>
            </div>
          ))}
        </div>
      </article>

      {loading ? <p>Loading sendable contacts…</p> : null}
      {!loading && rows.length === 0 ? <EmptyStatePanel title="No sendable contacts" description="No sendable records matched current filters." /> : null}

      {!loading && rows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1080 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Contact</th>
                <th style={{ textAlign: "left", padding: 8 }}>Email</th>
                <th style={{ textAlign: "left", padding: 8 }}>Client</th>
                <th style={{ textAlign: "left", padding: 8 }}>Account</th>
                <th style={{ textAlign: "left", padding: 8 }}>Sendable</th>
                <th style={{ textAlign: "left", padding: 8 }}>Enrollments</th>
                <th style={{ textAlign: "left", padding: 8 }}>Handoffs</th>
                <th style={{ textAlign: "left", padding: 8 }}>Threads</th>
                <th style={{ textAlign: "left", padding: 8 }}>Updated</th>
              </tr>
            </thead>
            <tbody>
              {asArray(rows).map((row, index) => {
                const account = asObject(row.account);
                const client = asObject(row.client);
                const counts = asObject(row._count);
                return (
                  <tr key={asString(row.id, `sendable-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{`${asString(row.firstName, "")} ${asString(row.lastName, "")}`.trim() || "—"}</td>
                    <td style={{ padding: 8 }}>{asString(row.email)}</td>
                    <td style={{ padding: 8 }}>{asString(client.clientName, asString(row.clientId))}</td>
                    <td style={{ padding: 8 }}>{asString(account.accountName, asString(row.accountId))}</td>
                    <td style={{ padding: 8 }}><StatusBadge status={asString(row.sendableStatus, "unknown")} /></td>
                    <td style={{ padding: 8 }}>{asNumber(counts.sequenceEnrollments, 0)}</td>
                    <td style={{ padding: 8 }}>{asNumber(counts.handoffs, 0)}</td>
                    <td style={{ padding: 8 }}>{asNumber(counts.threads, 0)}</td>
                    <td style={{ padding: 8 }}>{isoOrDash(row.updatedAt)}</td>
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

