"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { StatusBadge } from "@/components/data-ops/status-badge";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createClientsApi } from "@/features/admin/clients/api/clients-api";
import { asArray, asNumber, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createCampaignsApi } from "@/features/campaigns/api/campaigns-api";
import { createContactDiscoveryRunsApi } from "@/features/contact-discovery-runs/api/contact-discovery-runs-api";
import { useApi } from "@/providers/api-provider";

export function ContactDiscoveryRunsListScreen({
  basePath
}: {
  basePath: "/operator/ingestion/contact-runs" | "/admin/ingestion/contact-runs";
}) {
  const api = useApi();
  const discoveryApi = useMemo(() => createContactDiscoveryRunsApi(api), [api]);
  const clientsApi = useMemo(() => createClientsApi(api), [api]);
  const campaignsApi = useMemo(() => createCampaignsApi(api), [api]);

  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [clientId, setClientId] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [status, setStatus] = useState("");

  const [newClientId, setNewClientId] = useState("");
  const [newCampaignId, setNewCampaignId] = useState("");
  const [newLimitPerAccount, setNewLimitPerAccount] = useState("3");
  const [newDryRun, setNewDryRun] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [clientOptions, setClientOptions] = useState<Record<string, unknown>[]>([]);
  const [campaignOptions, setCampaignOptions] = useState<Record<string, unknown>[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await discoveryApi.list({
        clientId: clientId || undefined,
        campaignId: campaignId || undefined,
        status: status || undefined,
        limit: 120
      });
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load contact discovery runs");
    } finally {
      setLoading(false);
    }
  }, [campaignId, clientId, discoveryApi, status]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let active = true;

    async function loadOptions() {
      setLoadingOptions(true);
      try {
        const [clients, campaigns] = await Promise.all([clientsApi.list({ includeInactive: true }), campaignsApi.list()]);
        if (!active) return;
        setClientOptions(asArray(clients));
        setCampaignOptions(asArray(campaigns));
      } catch {
        if (!active) return;
        setClientOptions([]);
        setCampaignOptions([]);
      } finally {
        if (active) setLoadingOptions(false);
      }
    }

    void loadOptions();

    return () => {
      active = false;
    };
  }, [campaignsApi, clientsApi]);

  const filteredCampaignOptions = useMemo(() => {
    if (!newClientId) return campaignOptions;
    return campaignOptions.filter((campaign) => {
      const clientValue = asString(campaign.clientId, "");
      if (!clientValue) return true;
      return clientValue === newClientId;
    });
  }, [campaignOptions, newClientId]);

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await discoveryApi.create({
        clientId: newClientId,
        campaignId: newCampaignId,
        limitPerAccount: Math.max(1, Math.min(10, Number(newLimitPerAccount) || 3)),
        dryRun: newDryRun,
        enrichmentSource: "mock_contact_enrichment",
        emailVerificationSource: "mock_email_verification"
      });
      setNotice("Contact discovery run created");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create contact discovery run");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Contact discovery runs</h1>
        <p style={{ marginTop: 6, marginBottom: 0 }}>Run enrichment, verification, and candidate-level review workflow.</p>
      </header>

      <form onSubmit={onCreate} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Create run</h2>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
          <label>
            Client
            <br />
            <select
              value={newClientId}
              onChange={(e) => {
                setNewClientId(e.target.value);
                setNewCampaignId("");
              }}
              required
              disabled={submitting || loadingOptions}
            >
              <option value="">Select client…</option>
              {clientOptions.map((client, index) => {
                const id = asString(client.id, `client-${index}`);
                const label = asString(client.displayName, asString(client.legalName, id));
                return (
                  <option key={id} value={id}>
                    {label} ({id})
                  </option>
                );
              })}
            </select>
          </label>
          <label>
            Campaign
            <br />
            <select value={newCampaignId} onChange={(e) => setNewCampaignId(e.target.value)} required disabled={submitting || loadingOptions}>
              <option value="">Select campaign…</option>
              {filteredCampaignOptions.map((campaign, index) => {
                const id = asString(campaign.id, `campaign-${index}`);
                const name = asString(campaign.campaignName, id);
                return (
                  <option key={id} value={id}>
                    {name} ({id})
                  </option>
                );
              })}
            </select>
          </label>
          <label>
            Limit/account
            <br />
            <input value={newLimitPerAccount} onChange={(e) => setNewLimitPerAccount(e.target.value)} disabled={submitting} />
          </label>
          <label>
            <input type="checkbox" checked={newDryRun} onChange={(e) => setNewDryRun(e.target.checked)} disabled={submitting} /> Dry run
          </label>
          <button type="submit" disabled={submitting}>{submitting ? "Creating…" : "Create discovery run"}</button>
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
      {loading ? <p>Loading contact discovery runs…</p> : null}
      {!loading && rows.length === 0 ? <EmptyStatePanel title="No discovery runs" description="Create a run or relax filters." /> : null}

      {!loading && rows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1000 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Run</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Client</th>
                <th style={{ textAlign: "left", padding: 8 }}>Campaign</th>
                <th style={{ textAlign: "left", padding: 8 }}>Discovered</th>
                <th style={{ textAlign: "left", padding: 8 }}>Imported</th>
                <th style={{ textAlign: "left", padding: 8 }}>Review required</th>
                <th style={{ textAlign: "left", padding: 8 }}>Created</th>
                <th style={{ textAlign: "left", padding: 8 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {asArray(rows).map((row, index) => {
                const counters = asObject(row.countersSummary);
                return (
                  <tr key={asString(row.id, `contact-run-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{asString(row.id)}</td>
                    <td style={{ padding: 8 }}><StatusBadge status={asString(row.status, "unknown")} /></td>
                    <td style={{ padding: 8 }}>{asString(row.clientId)}</td>
                    <td style={{ padding: 8 }}>{asString(row.campaignId)}</td>
                    <td style={{ padding: 8 }}>{asNumber(counters.discovered, 0)}</td>
                    <td style={{ padding: 8 }}>{asNumber(counters.imported, 0)}</td>
                    <td style={{ padding: 8 }}>{asNumber(counters.reviewRequired, 0)}</td>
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

