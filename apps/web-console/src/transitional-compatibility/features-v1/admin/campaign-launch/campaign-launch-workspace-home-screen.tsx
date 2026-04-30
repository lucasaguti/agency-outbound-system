"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import { createCampaignsApi } from "@/features/campaigns/api/campaigns-api";
import { useApi } from "@/providers/api-provider";

const STAGES = ["Strategy", "Sequence & Copy", "Campaign Assembly", "Readiness & Launch"];

export function CampaignLaunchWorkspaceHomeScreen() {
  const api = useApi();
  const campaignsApi = useMemo(() => createCampaignsApi(api), [api]);

  const [campaigns, setCampaigns] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCampaigns(await campaignsApi.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load launch workspace campaigns");
    } finally {
      setLoading(false);
    }
  }, [campaignsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  const draftCount = campaigns.filter((row) => asString(row.status, "") === "DRAFT").length;
  const awaitingChecksCount = campaigns.filter((row) => asString(row.status, "") === "AWAITING_LAUNCH_CHECKS").length;

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0 }}>Campaign launch workspace</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>
            Stage-based orchestration aligned to v1.5 readiness cards: fixed required cards plus optional governance groups.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link href="/admin/campaigns/new">Create campaign</Link>
          <Link href="/admin/campaigns">Open campaigns list</Link>
          <button type="button" onClick={() => void load()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#f8fafc" }}>
        <h2 style={{ marginTop: 0 }}>How this workspace works (v1.5 readiness model)</h2>
        <p style={{ marginTop: 0 }}>
          Use this shell to move through launch stages in order. Reusable assets stay in their existing admin forms; this workspace coordinates readiness, blockers,
          and launch actions.
        </p>
        <ul style={{ marginTop: 0, marginBottom: 10, paddingLeft: 18 }}>
          <li>Required readiness is represented by four fixed cards: Lead, Message, Delivery, and Launch Authority.</li>
          <li>Optional readiness groups remain visible as governance/advisory signals.</li>
          <li>Reasons and next actions are shown per card to guide remediation.</li>
        </ul>
        <ol style={{ margin: 0, paddingLeft: 18 }}>
          {STAGES.map((stage) => (
            <li key={stage}>{stage}</li>
          ))}
        </ol>
      </article>

      <article style={{ border: "1px solid #dbeafe", borderRadius: 10, padding: 12, background: "#eff6ff" }}>
        <h2 style={{ marginTop: 0, marginBottom: 8 }}>Campaign-type guidance</h2>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li>
            <strong>BUSINESS:</strong> minimal-input create path is intentional. Start quickly, then use readiness cards to close required blockers.
          </li>
          <li>
            <strong>AGENCY:</strong> optional governance should stay highly visible due to client-context and operational controls.
          </li>
        </ul>
      </article>

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
        <h2 style={{ marginTop: 0, marginBottom: 8 }}>Pinned blockers and next actions</h2>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li>Draft campaigns: {draftCount} (next action: run launch checks to populate required readiness cards)</li>
          <li>Awaiting launch checks/approval: {awaitingChecksCount} (next action: resolve required-card blockers and approve)</li>
          <li>
            Missing upstream dependencies? Use quick links: <Link href="/admin/playbooks">Playbooks</Link> · <Link href="/admin/offers">Offers</Link> ·{" "}
            <Link href="/admin/sequence-presets">Sequence presets</Link> · <Link href="/admin/templates">Templates</Link>
          </li>
        </ul>
      </article>

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>Campaign launch routes</h2>
        {loading ? <p>Loading campaigns…</p> : null}
        {!loading && campaigns.length === 0 ? <p>No campaigns available yet. Create one, then return to launch orchestration.</p> : null}
        {!loading && campaigns.length > 0 ? (
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {asArray(campaigns).map((row, index) => {
              const id = asString(row.id, "");
              return (
                <li key={asString(row.id, `campaign-${index}`)}>
                  <Link href={`/admin/campaigns/${encodeURIComponent(id)}/launch`}>{asString(row.campaignName, id)}</Link> · status:{asString(row.status, "n/a")} ·{" "}
                  <Link href={`/admin/campaigns/${encodeURIComponent(id)}`}>Open campaign detail</Link>
                </li>
              );
            })}
          </ul>
        ) : null}
      </article>
    </section>
  );
}

