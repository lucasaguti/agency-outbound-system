"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { StatusBadge } from "@/components/data-ops/status-badge";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asNumber, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createIngestionResearchApi } from "@/features/ingestion-research/api/ingestion-research-api";
import { useApi } from "@/providers/api-provider";

export function SeedProfilesListScreen({
  detailBasePath
}: {
  detailBasePath: "/operator/ingestion/research/seed-profiles" | "/admin/ingestion/research/seed-profiles";
}) {
  const api = useApi();
  const researchApi = useMemo(() => createIngestionResearchApi(api), [api]);

  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [clientId, setClientId] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [status, setStatus] = useState("");

  const [newClientId, setNewClientId] = useState("");
  const [newCampaignId, setNewCampaignId] = useState("");
  const [newSourceType, setNewSourceType] = useState("MOCK");
  const [newSourceLabel, setNewSourceLabel] = useState("");
  const [newSourceRef, setNewSourceRef] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await researchApi.listSeedProfiles({
        clientId: clientId || undefined,
        campaignId: campaignId || undefined,
        status: status || undefined,
        limit: 120
      });
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load seed profiles");
    } finally {
      setLoading(false);
    }
  }, [campaignId, clientId, researchApi, status]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await researchApi.createSeedProfile({
        clientId: newClientId,
        campaignId: newCampaignId || undefined,
        sourceType: newSourceType,
        sourceLabel: newSourceLabel || undefined,
        sourceRef: newSourceRef || undefined,
        seedPayload: {
          sourceType: newSourceType,
          sourceLabel: newSourceLabel,
          sourceRef: newSourceRef
        }
      });
      setNotice("Seed profile created");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create seed profile");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Seed research profiles</h1>
        <p style={{ marginTop: 6, marginBottom: 0 }}>Create deterministic or manual seed profiles and launch seed-guided research.</p>
      </header>

      <form onSubmit={onCreate} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Create seed profile</h2>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
          <label>
            Client ID
            <br />
            <input value={newClientId} onChange={(e) => setNewClientId(e.target.value)} required disabled={submitting} />
          </label>
          <label>
            Campaign ID
            <br />
            <input value={newCampaignId} onChange={(e) => setNewCampaignId(e.target.value)} disabled={submitting} />
          </label>
          <label>
            Source Type
            <br />
            <select value={newSourceType} onChange={(e) => setNewSourceType(e.target.value)} disabled={submitting}>
              <option value="MOCK">MOCK</option>
              <option value="MANUAL">MANUAL</option>
              <option value="IMPORT">IMPORT</option>
            </select>
          </label>
          <label>
            Source Label
            <br />
            <input value={newSourceLabel} onChange={(e) => setNewSourceLabel(e.target.value)} disabled={submitting} />
          </label>
          <label>
            Source Ref
            <br />
            <input value={newSourceRef} onChange={(e) => setNewSourceRef(e.target.value)} disabled={submitting} />
          </label>
          <button type="submit" disabled={submitting}>{submitting ? "Creating…" : "Create seed profile"}</button>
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
          <input value={status} onChange={(e) => setStatus(e.target.value)} placeholder="RESEARCH_PENDING" />
        </label>
        <button type="button" onClick={() => void load()} disabled={loading}>{loading ? "Loading…" : "Apply filters"}</button>
      </div>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading seed profiles…</p> : null}
      {!loading && rows.length === 0 ? <EmptyStatePanel title="No seed profiles" description="Create one or relax filters." /> : null}

      {!loading && rows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 960 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Profile</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Client</th>
                <th style={{ textAlign: "left", padding: 8 }}>Campaign</th>
                <th style={{ textAlign: "left", padding: 8 }}>Source</th>
                <th style={{ textAlign: "left", padding: 8 }}>Runs</th>
                <th style={{ textAlign: "left", padding: 8 }}>Created</th>
                <th style={{ textAlign: "left", padding: 8 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {asArray(rows).map((row, index) => {
                const count = asObject(row._count);
                return (
                  <tr key={asString(row.id, `seed-profile-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{asString(row.id)}</td>
                    <td style={{ padding: 8 }}><StatusBadge status={asString(row.status, "unknown")} /></td>
                    <td style={{ padding: 8 }}>{asString(row.clientId)}</td>
                    <td style={{ padding: 8 }}>{asString(row.campaignId)}</td>
                    <td style={{ padding: 8 }}>{asString(row.sourceType, asString(row.sourceLabel, "-"))}</td>
                    <td style={{ padding: 8 }}>{asNumber(count.researchRuns, 0)}</td>
                    <td style={{ padding: 8 }}>{isoOrDash(row.createdAt)}</td>
                    <td style={{ padding: 8 }}>
                      <Link href={`${detailBasePath}/${asString(row.id, "")}`}>Open</Link>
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

