"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { StatusBadge } from "@/components/data-ops/status-badge";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asNumber, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createIngestionRunsApi } from "@/features/ingestion-runs/api/ingestion-runs-api";
import { useApi } from "@/providers/api-provider";

export function IngestionRunsListScreen({ basePath }: { basePath: "/operator/ingestion/account-runs" | "/admin/ingestion/account-runs" }) {
  const api = useApi();
  const ingestionApi = useMemo(() => createIngestionRunsApi(api), [api]);

  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [clientId, setClientId] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [status, setStatus] = useState("");

  const [newClientId, setNewClientId] = useState("");
  const [newCampaignId, setNewCampaignId] = useState("");
  const [newDryRun, setNewDryRun] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await ingestionApi.list({
        clientId: clientId || undefined,
        campaignId: campaignId || undefined,
        status: status || undefined,
        limit: 120
      });
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ingestion runs");
    } finally {
      setLoading(false);
    }
  }, [campaignId, clientId, ingestionApi, status]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await ingestionApi.create({
        clientId: newClientId,
        campaignId: newCampaignId,
        primarySource: "mock_primary_account_source",
        secondaryValidationSources: ["mock_secondary_validation_source"],
        dryRun: newDryRun
      });
      setNotice("Account ingestion run created");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create ingestion run");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Account ingestion runs</h1>
        <p style={{ marginTop: 6, marginBottom: 0 }}>Start canonical account sourcing runs and inspect counters and outcomes.</p>
      </header>

      <form onSubmit={onCreate} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Create run</h2>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
          <label>
            Client ID
            <br />
            <input value={newClientId} onChange={(e) => setNewClientId(e.target.value)} required disabled={submitting} />
          </label>
          <label>
            Campaign ID
            <br />
            <input value={newCampaignId} onChange={(e) => setNewCampaignId(e.target.value)} required disabled={submitting} />
          </label>
          <label>
            <input type="checkbox" checked={newDryRun} onChange={(e) => setNewDryRun(e.target.checked)} disabled={submitting} /> Dry run
          </label>
          <button type="submit" disabled={submitting}>{submitting ? "Creating…" : "Create ingestion run"}</button>
        </div>
      </form>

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
        <label>
          Status
          <br />
          <input value={status} onChange={(e) => setStatus(e.target.value)} placeholder="COMPLETED" />
        </label>
        <button type="button" onClick={() => void load()} disabled={loading}>{loading ? "Loading…" : "Apply filters"}</button>
      </div>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading ingestion runs…</p> : null}
      {!loading && rows.length === 0 ? <EmptyStatePanel title="No ingestion runs" description="Create a run or relax filters." /> : null}

      {!loading && rows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1000 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Run</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Client</th>
                <th style={{ textAlign: "left", padding: 8 }}>Campaign</th>
                <th style={{ textAlign: "left", padding: 8 }}>Imported</th>
                <th style={{ textAlign: "left", padding: 8 }}>Duplicate</th>
                <th style={{ textAlign: "left", padding: 8 }}>Rejected</th>
                <th style={{ textAlign: "left", padding: 8 }}>Created</th>
                <th style={{ textAlign: "left", padding: 8 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {asArray(rows).map((row, index) => {
                const counters = asObject(row.countersSummary);
                return (
                  <tr key={asString(row.id, `ing-run-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{asString(row.id)}</td>
                    <td style={{ padding: 8 }}><StatusBadge status={asString(row.status, "unknown")} /></td>
                    <td style={{ padding: 8 }}>{asString(row.clientId)}</td>
                    <td style={{ padding: 8 }}>{asString(row.campaignId)}</td>
                    <td style={{ padding: 8 }}>{asNumber(counters.imported, 0)}</td>
                    <td style={{ padding: 8 }}>{asNumber(counters.duplicate, 0)}</td>
                    <td style={{ padding: 8 }}>{asNumber(counters.rejected, 0)}</td>
                    <td style={{ padding: 8 }}>{isoOrDash(row.createdAt)}</td>
                    <td style={{ padding: 8 }}><Link href={`${basePath}/${asString(row.id, "")}`}>Open</Link></td>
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

