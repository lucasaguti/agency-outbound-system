"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asObject, asString } from "@/features/client/shared/value-utils";
import { createReportsApi } from "@/features/reports/api/reports-api";
import { useApi } from "@/providers/api-provider";
import { useSession } from "@/providers/session-provider";

type HandoffRecord = Record<string, unknown>;

export function HandoffLogScreen() {
  const { session } = useSession();
  const api = useApi();
  const reportsApi = useMemo(() => createReportsApi(api), [api]);

  const [items, setItems] = useState<HandoffRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!session?.clientId) {
        throw new Error("Client context missing. Please log in again.");
      }

      const overview = await reportsApi.getClientOverview(session.clientId);
      const campaigns = asArray(overview.activeCampaigns);

      const handoffRows = await Promise.all(
        campaigns.map(async (campaign) => {
          const campaignId = asString(campaign.id, "");
          if (!campaignId) return [] as HandoffRecord[];
          const handoffs = await reportsApi.getCampaignHandoffs(campaignId, 100);
          return handoffs.map((handoff) => ({
            ...handoff,
            campaignId,
            campaignName: asString(campaign.campaignName)
          }));
        })
      );

      const flattened = handoffRows.flat() as HandoffRecord[];
      flattened.sort((a, b) => {
        const ao = asObject(a);
        const bo = asObject(b);
        const ta = new Date(asString(ao.updatedAt, asString(ao.createdAt, "1970-01-01"))).getTime();
        const tb = new Date(asString(bo.updatedAt, asString(bo.createdAt, "1970-01-01"))).getTime();
        return tb - ta;
      });
      setItems(flattened);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load handoff timeline");
    } finally {
      setLoading(false);
    }
  }, [reportsApi, session?.clientId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>Handoff timeline</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>Client-safe handoff visibility for your campaigns.</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading handoff timeline…</p> : null}
      {!loading && items.length === 0 ? <p>No handoffs are currently visible for your campaigns.</p> : null}

      {!loading && items.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Campaign</th>
                <th style={{ textAlign: "left", padding: 8 }}>Handoff type</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Qualification</th>
                <th style={{ textAlign: "left", padding: 8 }}>Scheduled / Held</th>
                <th style={{ textAlign: "left", padding: 8 }}>Client note</th>
                <th style={{ textAlign: "left", padding: 8 }}>References</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => {
                const source = asObject(item);
                const clientVisible = Boolean(source.clientVisibleFlag);
                return (
                  <tr key={asString(source.id, `handoff-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{asString(source.campaignName, asString(source.campaignId))}</td>
                    <td style={{ padding: 8 }}>{asString(source.handoffType)}</td>
                    <td style={{ padding: 8 }}>{asString(source.status)}</td>
                    <td style={{ padding: 8 }}>{asString(source.qualificationStatus, "n/a")}</td>
                    <td style={{ padding: 8 }}>
                      <div>scheduledAt: {asString(source.scheduledAt, "n/a")}</div>
                      <div>heldAt: {asString(source.heldAt, "n/a")}</div>
                    </td>
                    <td style={{ padding: 8 }}>{clientVisible ? asString(source.notes, "(none)") : "(not visible)"}</td>
                    <td style={{ padding: 8 }}>
                      <div>handoffId:{asString(source.id)}</div>
                      <div>threadId:{asString(source.threadId, "n/a")}</div>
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

