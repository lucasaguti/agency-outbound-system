"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { StatusBadge } from "@/components/data-ops/status-badge";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createIngestionLlmAssistApi } from "@/features/ingestion-llm-assist/api/ingestion-llm-assist-api";
import { useApi } from "@/providers/api-provider";

export function LlmExceptionQueueScreen({ basePath }: { basePath: "/operator/ingestion-exceptions" | "/admin/ingestion-exceptions" }) {
  const api = useApi();
  const llmApi = useMemo(() => createIngestionLlmAssistApi(api), [api]);

  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clientId, setClientId] = useState("");
  const [campaignId, setCampaignId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await llmApi.listReviewQueue({
        clientId: clientId || undefined,
        campaignId: campaignId || undefined,
        limit: 200
      });
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load LLM exception queue");
    } finally {
      setLoading(false);
    }
  }, [llmApi, clientId, campaignId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>LLM assist exception queue</h1>
        <p style={{ marginTop: 6, marginBottom: 0 }}>
          Review-required LLM-assist candidates are prioritized for explicit operator/admin decisions.
        </p>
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
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? "Loading…" : "Apply filters"}
        </button>
      </div>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading LLM exception candidates…</p> : null}
      {!loading && rows.length === 0 ? (
        <EmptyStatePanel title="No exception candidates" description="No review-required LLM-assist candidates matched the selected filters." />
      ) : null}

      {!loading && rows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1100 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>LLM assist</th>
                <th style={{ textAlign: "left", padding: 8 }}>Contact</th>
                <th style={{ textAlign: "left", padding: 8 }}>Account</th>
                <th style={{ textAlign: "left", padding: 8 }}>Campaign</th>
                <th style={{ textAlign: "left", padding: 8 }}>Support</th>
                <th style={{ textAlign: "left", padding: 8 }}>Updated</th>
                <th style={{ textAlign: "left", padding: 8 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {asArray(rows).map((row, index) => {
                const account = asObject(row.account);
                const campaign = asObject(row.campaign);
                return (
                  <tr key={asString(row.id, `llm-exception-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>
                      <StatusBadge status={asString(row.status, "unknown")} />
                    </td>
                    <td style={{ padding: 8 }}>
                      <StatusBadge status={asString(row.llmAssistStatus, "unknown")} />
                    </td>
                    <td style={{ padding: 8 }}>{`${asString(row.firstName, "")} ${asString(row.lastName, "")}`.trim() || asString(row.email)}</td>
                    <td style={{ padding: 8 }}>{asString(account.accountName, asString(row.accountId))}</td>
                    <td style={{ padding: 8 }}>{asString(campaign.campaignName, asString(row.campaignId))}</td>
                    <td style={{ padding: 8 }}>{asString(row.requiredFieldSupportStatus)}</td>
                    <td style={{ padding: 8 }}>{isoOrDash(row.updatedAt)}</td>
                    <td style={{ padding: 8 }}>
                      <Link href={`${basePath}/${asString(row.id, "")}`}>Review</Link>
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

