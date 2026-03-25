"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { StatusBadge } from "@/components/data-ops/status-badge";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createAccountsApi } from "@/features/accounts/api/accounts-api";
import { asArray, asBoolean, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { useApi } from "@/providers/api-provider";

export function AccountsListScreen({ basePath }: { basePath: "/operator/accounts" | "/admin/accounts" }) {
  const api = useApi();
  const accountsApi = useMemo(() => createAccountsApi(api), [api]);

  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [geography, setGeography] = useState("");
  const [fitStatus, setFitStatus] = useState("");
  const [clientId, setClientId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(
        await accountsApi.list({
          q: q || undefined,
          geography: geography || undefined,
          fitStatus: fitStatus || undefined,
          clientId: clientId || undefined,
          limit: 100
        })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load accounts");
    } finally {
      setLoading(false);
    }
  }, [accountsApi, q, geography, fitStatus, clientId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Accounts</h1>
        <p style={{ marginTop: 6, marginBottom: 0 }}>Read-first account visibility for fit, saturation, and campaign linkage.</p>
      </header>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>
          Search
          <br />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="name/domain/segment" />
        </label>
        <label>
          Geography
          <br />
          <input value={geography} onChange={(e) => setGeography(e.target.value)} placeholder="US" />
        </label>
        <label>
          Fit status
          <br />
          <input value={fitStatus} onChange={(e) => setFitStatus(e.target.value)} placeholder="STRONG_FIT" />
        </label>
        <label>
          Client ID
          <br />
          <input value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="optional" />
        </label>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? "Loading…" : "Apply filters"}
        </button>
      </div>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading accounts…</p> : null}
      {!loading && rows.length === 0 ? (
        <EmptyStatePanel title="No accounts found" description="Try different filter values or clear search criteria." />
      ) : null}

      {!loading && rows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1100 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Account</th>
                <th style={{ textAlign: "left", padding: 8 }}>Domain</th>
                <th style={{ textAlign: "left", padding: 8 }}>Geography</th>
                <th style={{ textAlign: "left", padding: 8 }}>Type</th>
                <th style={{ textAlign: "left", padding: 8 }}>Fit</th>
                <th style={{ textAlign: "left", padding: 8 }}>Contacts</th>
                <th style={{ textAlign: "left", padding: 8 }}>Touched threads</th>
                <th style={{ textAlign: "left", padding: 8 }}>High-value</th>
                <th style={{ textAlign: "left", padding: 8 }}>Latest campaign</th>
                <th style={{ textAlign: "left", padding: 8 }}>Latest activity</th>
                <th style={{ textAlign: "left", padding: 8 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {asArray(rows).map((row, index) => {
                const contacts = asArray(row.contacts);
                const threads = asArray(row.threads);
                const latestCampaignId = asString(asObject(threads[0]).campaignId, asString(row.initialCampaignId));
                return (
                  <tr key={asString(row.id, `account-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{asString(row.accountName)}</td>
                    <td style={{ padding: 8 }}>{asString(row.websiteOrDomain)}</td>
                    <td style={{ padding: 8 }}>{asString(row.geography)}</td>
                    <td style={{ padding: 8 }}>{asString(row.accountType)}</td>
                    <td style={{ padding: 8 }}>
                      <StatusBadge status={asString(row.fitStatus, "unknown")} />
                    </td>
                    <td style={{ padding: 8 }}>{contacts.length}</td>
                    <td style={{ padding: 8 }}>{threads.length}</td>
                    <td style={{ padding: 8 }}>{asBoolean(row.highValueAccountFlag) ? "yes" : "no"}</td>
                    <td style={{ padding: 8 }}>{latestCampaignId}</td>
                    <td style={{ padding: 8 }}>{isoOrDash(threads[0]?.updatedAt ?? row.updatedAt)}</td>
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

