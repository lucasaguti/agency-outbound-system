"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createCampaignsApi } from "@/features/campaigns/api/campaigns-api";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { useSession } from "@/providers/session-provider";

type CampaignRecord = Record<string, unknown>;

export function CampaignsListScreen() {
  const api = useApi();
  const { session } = useSession();
  const campaignsApi = useMemo(() => createCampaignsApi(api), [api]);
  const isBusinessOwnership = session?.ownershipAccountType === "BUSINESS";

  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [campaignTypeFilter, setCampaignTypeFilter] = useState<"ALL" | "BUSINESS" | "AGENCY">("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filteredCampaigns = campaigns.filter((row) => {
    if (campaignTypeFilter === "ALL") {
      return true;
    }
    return asString(row.campaignType) === campaignTypeFilter;
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCampaigns(await campaignsApi.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load campaigns");
    } finally {
      setLoading(false);
    }
  }, [campaignsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ margin: 0 }}>Campaigns</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>
            {isBusinessOwnership
              ? "Launch checks, approval, activation, and evaluation visibility for business workflows without client-layer dependency."
              : "Launch checks, approval, activation, and evaluation visibility across business-owned and client-facing agency campaigns."}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <label style={{ display: "grid", gap: 4 }}>
            <span style={{ fontSize: 12 }}>Campaign type</span>
            <select
              value={campaignTypeFilter}
              onChange={(event) => setCampaignTypeFilter(event.target.value as "ALL" | "BUSINESS" | "AGENCY")}
            >
              <option value="ALL">All</option>
              <option value="BUSINESS">Business</option>
              <option value="AGENCY">Agency</option>
            </select>
          </label>
          <Link href="/admin/campaigns/new">New campaign</Link>
          <Link href="/admin/campaigns/launch">Launch workspace</Link>
          <button type="button" onClick={() => void load()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading campaigns…</p> : null}
      {!loading && filteredCampaigns.length === 0 ? <p>No campaigns for the selected type.</p> : null}

      {!loading && filteredCampaigns.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Campaign</th>
                <th style={{ textAlign: "left", padding: 8 }}>Type</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Evaluation</th>
                <th style={{ textAlign: "left", padding: 8 }}>Freeze</th>
                <th style={{ textAlign: "left", padding: 8 }}>Copy review</th>
                <th style={{ textAlign: "left", padding: 8 }}>Evidence</th>
              </tr>
            </thead>
            <tbody>
              {asArray(filteredCampaigns).map((row, index) => {
                const evaluation = (row.evaluationWindow ?? {}) as Record<string, unknown>;
                const copyReview = asArray(row.copyReviews)[0] ?? {};
                const campaignType = asString(row.campaignType, "AGENCY");
                return (
                  <tr key={asString(row.id, `campaign-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>
                      <Link href={`/admin/campaigns/${asString(row.id, "")}`}>{asString(row.campaignName)}</Link>
                      <small>
                        {" "}· <Link href={`/admin/campaigns/${encodeURIComponent(asString(row.id, ""))}/launch`}>Launch workspace</Link>
                      </small>
                    </td>
                    <td style={{ padding: 8 }}>{campaignType}</td>
                    <td style={{ padding: 8 }}>{asString(row.status)}</td>
                    <td style={{ padding: 8 }}>{asString(evaluation.status, "n/a")}</td>
                    <td style={{ padding: 8 }}>{String(Boolean(row.frozenAt))}</td>
                    <td style={{ padding: 8 }}>{asString(copyReview.reviewStatus, "n/a")}</td>
                    <td style={{ padding: 8 }}>
                      <div>campaignId:{asString(row.id)}</div>
                      <div>
                        {campaignType === "BUSINESS" ? "clientScope:not_applicable_for_business" : `clientScope:${asString(row.clientId, "none")}`}
                      </div>
                      <div>windowId:{asString(evaluation.id, "n/a")}</div>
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

