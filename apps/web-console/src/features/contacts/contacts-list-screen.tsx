"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { StatusBadge } from "@/components/data-ops/status-badge";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createContactsApi } from "@/features/contacts/api/contacts-api";
import { asArray, asBoolean, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { useApi } from "@/providers/api-provider";

export function ContactsListScreen({ basePath }: { basePath: "/operator/contacts" | "/admin/contacts" }) {
  const api = useApi();
  const contactsApi = useMemo(() => createContactsApi(api), [api]);

  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [buyerRole, setBuyerRole] = useState("");
  const [clientId, setClientId] = useState("");
  const [accountId, setAccountId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await contactsApi.list({
        q: q || undefined,
        buyerRole: buyerRole || undefined,
        clientId: clientId || undefined,
        accountId: accountId || undefined,
        limit: 100
      });
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load contacts");
    } finally {
      setLoading(false);
    }
  }, [contactsApi, q, buyerRole, clientId, accountId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Contacts</h1>
        <p style={{ marginTop: 6, marginBottom: 0 }}>Read-first contact visibility for sendability, suppression, and qualification.</p>
      </header>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>
          Search
          <br />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="name, email, role" />
        </label>
        <label>
          Buyer role
          <br />
          <input value={buyerRole} onChange={(e) => setBuyerRole(e.target.value)} placeholder="VP Marketing" />
        </label>
        <label>
          Client ID
          <br />
          <input value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="optional" />
        </label>
        <label>
          Account ID
          <br />
          <input value={accountId} onChange={(e) => setAccountId(e.target.value)} placeholder="optional" />
        </label>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? "Loading…" : "Apply filters"}
        </button>
      </div>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading contacts…</p> : null}

      {!loading && rows.length === 0 ? (
        <EmptyStatePanel title="No contacts found" description="Try loosening your filters or clear the search query." />
      ) : null}

      {!loading && rows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1200 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Contact</th>
                <th style={{ textAlign: "left", padding: 8 }}>Email</th>
                <th style={{ textAlign: "left", padding: 8 }}>Account</th>
                <th style={{ textAlign: "left", padding: 8 }}>Role</th>
                <th style={{ textAlign: "left", padding: 8 }}>Location / TZ</th>
                <th style={{ textAlign: "left", padding: 8 }}>Sendable</th>
                <th style={{ textAlign: "left", padding: 8 }}>Suppression</th>
                <th style={{ textAlign: "left", padding: 8 }}>Latest qualification</th>
                <th style={{ textAlign: "left", padding: 8 }}>Latest activity</th>
                <th style={{ textAlign: "left", padding: 8 }}>Campaign refs</th>
                <th style={{ textAlign: "left", padding: 8 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {asArray(rows).map((row, index) => {
                const account = asObject(row.account);
                const suppressions = asArray(row.suppressions);
                const qualifications = asArray(row.qualificationRecords);
                const threads = asArray(row.threads);
                const latestQualification = asString(qualifications[0]?.qualificationResult, "none");
                const suppressed = suppressions.some((record) => asBoolean(record.activeFlag, false));
                const campaignRefs = Array.from(
                  new Set(threads.map((thread) => asString(thread.campaignId, "")).filter((id) => id !== ""))
                );
                return (
                  <tr key={asString(row.id, `contact-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{`${asString(row.firstName, "")} ${asString(row.lastName, "")}`.trim() || "—"}</td>
                    <td style={{ padding: 8 }}>{asString(row.email)}</td>
                    <td style={{ padding: 8 }}>{asString(account.accountName)}</td>
                    <td style={{ padding: 8 }}>{asString(row.buyerRoleClassification)}</td>
                    <td style={{ padding: 8 }}>{`${asString(row.location)} / ${asString(row.timezone)}`}</td>
                    <td style={{ padding: 8 }}>
                      <StatusBadge status={asString(row.sendableStatus, "unknown")} />
                    </td>
                    <td style={{ padding: 8 }}>
                      <StatusBadge status={suppressed ? "suppressed" : "clear"} />
                    </td>
                    <td style={{ padding: 8 }}>
                      <StatusBadge status={latestQualification} />
                    </td>
                    <td style={{ padding: 8 }}>{isoOrDash(threads[0]?.updatedAt ?? row.updatedAt)}</td>
                    <td style={{ padding: 8 }}>{campaignRefs.length > 0 ? campaignRefs.join(", ") : "—"}</td>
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

