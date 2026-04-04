"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createCampaignEconomicsApi, type CampaignEconomicsSnapshotRecord } from "./api/campaign-economics-api";

function display(value: unknown, fallback = "n/a"): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

export function CampaignEconomicsScreen({ campaignId, basePath }: { campaignId: string; basePath: string }) {
  const api = useApi();
  const economicsApi = useMemo(() => createCampaignEconomicsApi(api), [api]);

  const [rows, setRows] = useState<CampaignEconomicsSnapshotRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [guidance, setGuidance] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<MutationEvidence | null>(null);

  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [dryRun, setDryRun] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const listed = await economicsApi.listByCampaign(campaignId, 30);
      setRows(listed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load campaign economics snapshots");
    } finally {
      setLoading(false);
    }
  }, [campaignId, economicsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  async function generateSnapshot() {
    if (mutating) return;
    setMutating(true);
    setError(null);
    setNotice(null);
    setGuidance(null);
    setEvidence(null);
    try {
      const generated = await economicsApi.generateSnapshot({
        campaignId,
        periodStart: periodStart || undefined,
        periodEnd: periodEnd || undefined,
        dryRun
      });
      setNotice(dryRun ? "Dry-run economics snapshot generated." : "Economics snapshot generated and persisted.");
      setGuidance(
        dryRun
          ? "Dry-run output is not persisted. Use this for exploratory analysis before committing a snapshot."
          : "Persisted snapshot created. Use detail view for full metric breakdown and historical comparison."
      );
      setEvidence(getMutationEvidence(generated));
      if (!dryRun) {
        await load();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate economics snapshot");
      setGuidance("Verify campaign visibility and date range validity, then retry generation.");
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setMutating(false);
    }
  }

  const latest = rows[0] ?? null;

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Campaign economics</h1>
        <small>
          campaignId: {campaignId} · <Link href={`/admin/campaigns/${encodeURIComponent(campaignId)}`}>Back to campaign detail</Link>
        </small>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href={`/admin/sequence-enrollments?campaignId=${encodeURIComponent(campaignId)}`}>View sequence enrollments</Link>
          <Link href={`/admin/suppressions?campaignId=${encodeURIComponent(campaignId)}`}>View campaign suppressions</Link>
        </div>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} guidance={guidance} evidence={evidence} />

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Economics summary</h2>
        {!latest ? (
          <EmptyStatePanel
            state="awaiting_first_run"
            title="No persisted snapshots yet"
            description="Campaign economics has no committed snapshot records yet."
            whyNow="Snapshot generation is an explicit operation and this summary stays read-only until one is created."
            whatChangesNext="After a non-dry-run snapshot succeeds, the latest economics summary appears here."
          />
        ) : null}
        {latest ? (
          <div style={{ display: "grid", gap: 4 }}>
            <div>Latest snapshot id: {asString(latest.id, "n/a")}</div>
            <div>Period: {asString(latest.periodStart, "n/a")} → {asString(latest.periodEnd, "n/a")}</div>
            <div>Dry run: {String(Boolean(latest.dryRun))}</div>
            <div>Estimated total cost: {display(latest.estimatedTotalCost)}</div>
            <div>
              Cost per reply / qualified reply / handoff: {display(latest.estimatedCostPerReply)} / {display(latest.estimatedCostPerQualifiedReply)} / {display(latest.estimatedCostPerHandoff)}
            </div>
          </div>
        ) : null}
      </article>

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Generate snapshot</h2>
        <p style={{ margin: 0 }}>Dry-run is analysis-only and non-persisted. Disable dry-run to create a persisted economics snapshot record.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(220px,1fr))", gap: 8 }}>
          <label>
            Period start (ISO)
            <input value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} placeholder="2026-04-01T00:00:00.000Z" />
          </label>
          <label>
            Period end (ISO)
            <input value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} placeholder="2026-04-08T00:00:00.000Z" />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 20 }}>
            <input type="checkbox" checked={dryRun} onChange={(e) => setDryRun(e.target.checked)} />
            Dry run (non-persisted)
          </label>
        </div>
        <div>
          <button type="button" onClick={() => void generateSnapshot()} disabled={mutating}>
            {mutating ? "Generating…" : "Generate snapshot"}
          </button>
        </div>
      </article>

      {loading ? <p>Loading economics snapshots…</p> : null}
      {!loading && rows.length === 0 ? (
        <EmptyStatePanel
          state="no_data_yet"
          title="No economics timeline yet"
          description="No persisted economics snapshots are available for this campaign."
          whyNow="Only non-dry-run snapshot generation persists records into history."
          whatChangesNext="Generate a snapshot with dry-run disabled to initialize the campaign economics timeline."
          nextSteps={[
            "Set period start/end for the intended reporting window.",
            "Disable dry-run when ready to persist.",
            "Refresh after generation to view history and detail links."
          ]}
        />
      ) : null}

      {!loading && rows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1200 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Snapshot</th>
                <th style={{ textAlign: "left", padding: 8 }}>Generated</th>
                <th style={{ textAlign: "left", padding: 8 }}>Dry run</th>
                <th style={{ textAlign: "left", padding: 8 }}>Total cost</th>
                <th style={{ textAlign: "left", padding: 8 }}>Reply efficiency</th>
                <th style={{ textAlign: "left", padding: 8 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const id = asString(row.id, `snapshot-${index}`);
                return (
                  <tr key={id} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{id}</td>
                    <td style={{ padding: 8 }}>{asString(row.createdAt, asString(row.periodEnd, "n/a"))}</td>
                    <td style={{ padding: 8 }}>{String(Boolean(row.dryRun))}</td>
                    <td style={{ padding: 8 }}>{display(row.estimatedTotalCost)}</td>
                    <td style={{ padding: 8 }}>
                      <div>Replies: {display(row.replyCount, "0")}</div>
                      <div>Qualified: {display(row.qualifiedReplyCount, "0")}</div>
                      <div>Handoffs: {display(row.handoffCount, "0")}</div>
                    </td>
                    <td style={{ padding: 8 }}>
                      <Link href={`${basePath}/${encodeURIComponent(id)}`}>View detail</Link>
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

