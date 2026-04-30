"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createSuppressionsApi } from "./api/suppressions-api";

type SuppressionRow = Record<string, unknown>;

export function SuppressionsListScreen({
  basePath,
  readOnly,
  createHref
}: {
  basePath: string;
  readOnly?: boolean;
  createHref?: string;
}) {
  const api = useApi();
  const suppressionsApi = useMemo(() => createSuppressionsApi(api), [api]);

  const [rows, setRows] = useState<SuppressionRow[]>([]);
  const [scope, setScope] = useState("");
  const [activeFlag, setActiveFlag] = useState("");
  const [clientId, setClientId] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [contactId, setContactId] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(
        await suppressionsApi.list({
          scope: scope || undefined,
          activeFlag: activeFlag || undefined,
          clientId: clientId || undefined,
          campaignId: campaignId || undefined,
          contactId: contactId || undefined,
          email: email || undefined
        })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load suppressions");
    } finally {
      setLoading(false);
    }
  }, [activeFlag, campaignId, clientId, contactId, email, scope, suppressionsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>Suppressions</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>Canonical safety surface with scope-aware suppression visibility and auditability.</p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {!readOnly && createHref ? <Link href={createHref}>New suppression</Link> : null}
          <button type="button" onClick={() => void load()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>
          Scope
          <br />
          <select value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="">All</option>
            <option value="GLOBAL">GLOBAL</option>
            <option value="CLIENT">CLIENT</option>
            <option value="CAMPAIGN">CAMPAIGN</option>
          </select>
        </label>
        <label>
          Active
          <br />
          <select value={activeFlag} onChange={(e) => setActiveFlag(e.target.value)}>
            <option value="">All</option>
            <option value="true">Active</option>
            <option value="false">Cleared/Inactive</option>
          </select>
        </label>
        <label>
          Client ID
          <br />
          <input value={clientId} onChange={(e) => setClientId(e.target.value)} />
        </label>
        <label>
          Campaign ID
          <br />
          <input value={campaignId} onChange={(e) => setCampaignId(e.target.value)} />
        </label>
        <label>
          Contact ID
          <br />
          <input value={contactId} onChange={(e) => setContactId(e.target.value)} />
        </label>
        <label>
          Email
          <br />
          <input value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
      </div>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading suppressions…</p> : null}
      {!loading && rows.length === 0 ? <p>No suppressions found for current filters.</p> : null}

      {!loading && rows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1080 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Target</th>
                <th style={{ textAlign: "left", padding: 8 }}>Scope</th>
                <th style={{ textAlign: "left", padding: 8 }}>Reason</th>
                <th style={{ textAlign: "left", padding: 8 }}>Active</th>
                <th style={{ textAlign: "left", padding: 8 }}>Context</th>
                <th style={{ textAlign: "left", padding: 8 }}>Updated</th>
                <th style={{ textAlign: "left", padding: 8 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const id = asString(row.id, `suppression-${index}`);
                const target = asString(row.contactId, "") || asString(row.email, "") || id;
                const context = [asString(row.clientId, ""), asString(row.campaignId, "")].filter(Boolean).join(" · ");
                return (
                  <tr key={id} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{target}</td>
                    <td style={{ padding: 8 }}>{asString(row.scope, "n/a")}</td>
                    <td style={{ padding: 8 }}>{asString(row.reason, "n/a")}</td>
                    <td style={{ padding: 8 }}>{String(Boolean(row.activeFlag))}</td>
                    <td style={{ padding: 8 }}>{context || "n/a"}</td>
                    <td style={{ padding: 8 }}>{asString(row.updatedAt, "n/a")}</td>
                    <td style={{ padding: 8 }}>
                      <Link href={`${basePath}/${encodeURIComponent(id)}`}>View</Link>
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

