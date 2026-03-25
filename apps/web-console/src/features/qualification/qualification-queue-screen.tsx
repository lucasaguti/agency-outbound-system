"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { StatusBadge } from "@/components/data-ops/status-badge";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createQualificationApi } from "@/features/qualification/api/qualification-api";
import { useApi } from "@/providers/api-provider";

type ResultFilter = "" | "APPROVED" | "REJECTED" | "REVIEW_REQUIRED";

export function QualificationQueueScreen({ basePath }: { basePath: "/operator/qualification" | "/admin/qualification" }) {
  const api = useApi();
  const qualificationApi = useMemo(() => createQualificationApi(api), [api]);

  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [result, setResult] = useState<ResultFilter>("");
  const [campaignId, setCampaignId] = useState("");
  const [clientId, setClientId] = useState("");
  const [buyerRole, setBuyerRole] = useState("");
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await qualificationApi.list({
        result: result || undefined,
        campaignId: campaignId || undefined,
        clientId: clientId || undefined,
        buyerRole: buyerRole || undefined,
        q: q || undefined,
        limit: 150
      });

      const sorted = [...data].sort((a, b) => {
        const ar = asString(a.qualificationResult, "");
        const br = asString(b.qualificationResult, "");
        if (ar === "REVIEW_REQUIRED" && br !== "REVIEW_REQUIRED") return -1;
        if (br === "REVIEW_REQUIRED" && ar !== "REVIEW_REQUIRED") return 1;
        return asString(b.createdAt, "").localeCompare(asString(a.createdAt, ""));
      });

      setRows(sorted);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load qualification records");
    } finally {
      setLoading(false);
    }
  }, [qualificationApi, result, campaignId, clientId, buyerRole, q]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Qualification queue</h1>
        <p style={{ marginTop: 6, marginBottom: 0 }}>Records are prioritized with review-required outcomes first.</p>
      </header>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>
          Result
          <br />
          <select value={result} onChange={(e) => setResult(e.target.value as ResultFilter)}>
            <option value="">all</option>
            <option value="REVIEW_REQUIRED">review_required</option>
            <option value="APPROVED">approved</option>
            <option value="REJECTED">rejected</option>
          </select>
        </label>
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
          Buyer role
          <br />
          <input value={buyerRole} onChange={(e) => setBuyerRole(e.target.value)} placeholder="optional" />
        </label>
        <label>
          Search
          <br />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="reason/contact email" />
        </label>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? "Loading…" : "Apply filters"}
        </button>
      </div>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading qualification records…</p> : null}
      {!loading && rows.length === 0 ? (
        <EmptyStatePanel title="No records" description="No qualification records matched the selected filters." />
      ) : null}

      {!loading && rows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1100 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Result</th>
                <th style={{ textAlign: "left", padding: 8 }}>Contact</th>
                <th style={{ textAlign: "left", padding: 8 }}>Account</th>
                <th style={{ textAlign: "left", padding: 8 }}>Campaign</th>
                <th style={{ textAlign: "left", padding: 8 }}>Scores</th>
                <th style={{ textAlign: "left", padding: 8 }}>Reason</th>
                <th style={{ textAlign: "left", padding: 8 }}>Created</th>
                <th style={{ textAlign: "left", padding: 8 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {asArray(rows).map((row, index) => {
                const contact = asObject(row.contact);
                const account = asObject(contact.account);
                const campaign = asObject(row.campaign);
                return (
                  <tr key={asString(row.id, `qualification-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>
                      <StatusBadge status={asString(row.qualificationResult, "unknown")} />
                    </td>
                    <td style={{ padding: 8 }}>{`${asString(contact.firstName, "")} ${asString(contact.lastName, "")}`.trim() || asString(contact.email)}</td>
                    <td style={{ padding: 8 }}>{asString(account.accountName)}</td>
                    <td style={{ padding: 8 }}>{asString(campaign.campaignName, asString(row.campaignId))}</td>
                    <td style={{ padding: 8 }}>
                      ICP {asString(String(row.icpSpecificityScore))} / Fit {asString(String(row.offerFitScore))} / Pers {asString(String(row.personalizationReadinessScore))}
                    </td>
                    <td style={{ padding: 8 }}>{asString(row.reviewReason, asString(row.manualReviewReason, asString(row.autoApprovalReason)))}</td>
                    <td style={{ padding: 8 }}>{isoOrDash(row.createdAt)}</td>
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

