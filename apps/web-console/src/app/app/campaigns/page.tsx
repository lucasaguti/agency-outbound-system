"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { phase2Request, type UiState } from "../_lib/phase2-api";

type CampaignRow = { id: string; campaignName: string; status: string };
type WorkspaceSummary = {
  campaign: {
    id: string;
    campaignName: string;
    status: string;
    laneMode?: string | null;
    dispatchSchedule?: { dailyDispatchTarget?: number; dispatchDaysJson?: string[] } | null;
    substrateSnapshots?: Array<{ completenessStatus?: string }>;
  };
  latestReadinessSnapshot?: { overallReady?: boolean } | null;
  latestLaunchRecord?: { status?: string } | null;
};

type ReplenishmentSummary = {
  campaignId: string;
  isApplicable: boolean;
  profile: {
    isEnabled: boolean;
    applicableLaneSource: string;
    weeklyRequiredCandidates: number;
    targetPoolSize: number;
  } | null;
  latestEvaluation?: {
    eligibilityStatus?: string;
    skipReason?: string | null;
    deficitCount?: number;
  } | null;
  latestRun?: {
    status?: string;
    requestedCandidateCount?: number;
    insertedCount?: number;
    rejectedCount?: number;
    suppressedCount?: number;
    failureReason?: string | null;
    skipReason?: string | null;
    completedAt?: string | null;
  } | null;
  poolSufficiency?: {
    readyCandidateCount?: number;
    weeklyRequiredCandidates?: number;
    targetPoolSize?: number;
    deficitCount?: number;
    sufficiencyStatus?: string;
    computedAt?: string;
  } | null;
  nextScheduledAt?: string | null;
};

type CampaignDashboardRow = {
  workspace: WorkspaceSummary;
  replenishment: ReplenishmentSummary | null;
};

export default function CampaignsPage() {
  const [state, setState] = useState<UiState>("LOADING");
  const [rows, setRows] = useState<CampaignDashboardRow[]>([]);
  const [launchingId, setLaunchingId] = useState<string | null>(null);

  useEffect(() => {
    phase2Request<CampaignRow[]>("/campaigns")
      .then(async (data) => {
        if (!data.length) {
          setRows([]);
          setState("EMPTY");
          return;
        }

        const enriched = await Promise.all(
          data.map(async (row) => {
            const workspace = await phase2Request<WorkspaceSummary>(`/campaigns/${row.id}/workspace`);
            const replenishment = await phase2Request<ReplenishmentSummary>(`/campaigns/${row.id}/replenishment`).catch(() => null);
            return { workspace, replenishment };
          })
        );
        setRows(enriched);
        setState("READY");
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        setState(message.includes("UNAUTHORIZED") ? "UNAUTHORIZED" : "NETWORK_ERROR");
      });
  }, []);

  const summary = {
    total: rows.length,
    draft: rows.filter((r) => r.workspace.campaign.status === "DRAFT").length,
    ready: rows.filter((r) => r.workspace.campaign.status === "READY" || r.workspace.campaign.status === "APPROVED").length,
    launched: rows.filter((r) => r.workspace.campaign.status === "LAUNCHED").length,
    blocked: rows.filter((r) => !r.workspace.latestReadinessSnapshot?.overallReady).length,
    replenishmentEnabled: rows.filter((r) => r.replenishment?.profile?.isEnabled).length,
    belowTarget: rows.filter((r) => (r.replenishment?.poolSufficiency?.deficitCount ?? 0) > 0).length,
    failedThisWeek: rows.filter((r) => r.replenishment?.latestRun?.status === "FAILED").length
  };

  async function launchNow(id: string) {
    setLaunchingId(id);
    try {
      await phase2Request(`/campaigns/${id}/launch`, { method: "POST" });
      const refreshedWorkspace = await phase2Request<WorkspaceSummary>(`/campaigns/${id}/workspace`);
      const refreshedReplenishment = await phase2Request<ReplenishmentSummary>(`/campaigns/${id}/replenishment`).catch(() => null);
      setRows((prev) => prev.map((r) => (r.workspace.campaign.id === id ? { workspace: refreshedWorkspace, replenishment: refreshedReplenishment } : r)));
    } finally {
      setLaunchingId(null);
    }
  }

  function deriveReplenishmentState(row: CampaignDashboardRow): string {
    const lane = row.workspace.campaign.laneMode;
    if (lane === "A") return "NOT_APPLICABLE";
    if (row.workspace.campaign.status === "PAUSED") return "BLOCKED";
    if (row.replenishment?.latestRun?.status === "RUNNING") return "RUNNING";
    if (row.replenishment?.latestRun?.status === "FAILED") return "FAILED";
    if ((row.replenishment?.poolSufficiency?.deficitCount ?? 0) > 0) return "DEFICIT_DETECTED";
    return "SUFFICIENT";
  }

  function statusCopy(row: CampaignDashboardRow): string {
    const state = deriveReplenishmentState(row);
    if (state === "NOT_APPLICABLE") return "Weekly replenishment not applicable for lane A.";
    if (state === "BLOCKED") return row.workspace.campaign.status === "PAUSED" ? "Replenishment paused while campaign is paused." : "OpenAI web search must be enabled for lane-B replenishment.";
    if (state === "SUFFICIENT") return "Pool above weekly target.";
    if (state === "DEFICIT_DETECTED") return "Pool below weekly target; replenishment queued.";
    if (state === "FAILED") return row.replenishment?.latestRun?.failureReason ?? "Latest replenishment run failed.";
    return "Weekly replenishment run in progress.";
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between" }}>
        <h1 style={{ margin: 0 }}>Campaigns</h1>
        <Link href="/app/campaigns/new">Create campaign</Link>
      </header>

      {state === "READY" && (
        <section style={{ display: "grid", gridTemplateColumns: "repeat(8, minmax(120px, 1fr))", gap: 8 }}>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>{summary.total}</strong><div>Total</div></div>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>{rows.filter((r) => r.workspace.campaign.status === "ACTIVE").length}</strong><div>Active campaigns</div></div>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>{summary.replenishmentEnabled}</strong><div>B/DUAL replenishment enabled</div></div>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>{summary.belowTarget}</strong><div>Below target pool</div></div>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>{summary.failedThisWeek}</strong><div>Failed replenishment runs</div></div>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>{summary.draft}</strong><div>Draft</div></div>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>{summary.ready}</strong><div>Ready</div></div>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>{summary.launched}</strong><div>Launch accepted</div></div>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>{summary.blocked}</strong><div>Readiness blocked</div></div>
        </section>
      )}

      {state === "LOADING" && <p>Loading…</p>}
      {state === "EMPTY" && <p>No campaigns yet. Create a campaign draft to configure substrate.</p>}
      {state === "NETWORK_ERROR" && <p>Network error.</p>}
      {state === "UNAUTHORIZED" && <p>Unauthorized.</p>}
      {state === "READY" && (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left" }}>Name</th>
              <th style={{ textAlign: "left" }}>Status</th>
              <th style={{ textAlign: "left" }}>Lane</th>
              <th style={{ textAlign: "left" }}>Ready count</th>
              <th style={{ textAlign: "left" }}>Weekly required</th>
              <th style={{ textAlign: "left" }}>Target pool</th>
              <th style={{ textAlign: "left" }}>Deficit</th>
              <th style={{ textAlign: "left" }}>Replenishment status</th>
              <th style={{ textAlign: "left" }}>Next weekly run</th>
              <th style={{ textAlign: "left" }}>Latest result</th>
              <th style={{ textAlign: "left" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.workspace.campaign.id}>
                <td>{row.workspace.campaign.campaignName}</td>
                <td>
                  {row.workspace.campaign.status === "LAUNCHED" ? "Launch accepted (runtime activation pending future phase)" : row.workspace.campaign.status}
                </td>
                <td>{row.workspace.campaign.laneMode ?? "—"}</td>
                <td>{row.replenishment?.poolSufficiency?.readyCandidateCount ?? "—"}</td>
                <td>{row.replenishment?.poolSufficiency?.weeklyRequiredCandidates ?? row.replenishment?.profile?.weeklyRequiredCandidates ?? "—"}</td>
                <td>{row.replenishment?.poolSufficiency?.targetPoolSize ?? row.replenishment?.profile?.targetPoolSize ?? "—"}</td>
                <td>{row.replenishment?.poolSufficiency?.deficitCount ?? "—"}</td>
                <td>{deriveReplenishmentState(row)}</td>
                <td>{row.replenishment?.nextScheduledAt ? new Date(row.replenishment.nextScheduledAt).toLocaleString() : "—"}</td>
                <td>{statusCopy(row)}</td>
                <td>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <Link href={`/app/campaigns/${row.workspace.campaign.id}`}>open campaign</Link>
                    <Link href={`/app/campaigns/${row.workspace.campaign.id}`}>inspect replenishment history</Link>
                    <button
                      onClick={() => launchNow(row.workspace.campaign.id)}
                      disabled={!row.workspace.latestReadinessSnapshot?.overallReady || launchingId === row.workspace.campaign.id || row.workspace.campaign.status === "LAUNCHED"}
                    >
                      Launch
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p>Manual top-up controls are intentionally hidden in Phase 6.</p>
    </section>
  );
}

