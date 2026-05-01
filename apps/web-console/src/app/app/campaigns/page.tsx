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

export default function CampaignsPage() {
  const [state, setState] = useState<UiState>("LOADING");
  const [rows, setRows] = useState<WorkspaceSummary[]>([]);
  const [launchingId, setLaunchingId] = useState<string | null>(null);

  useEffect(() => {
    phase2Request<CampaignRow[]>("/campaigns")
      .then(async (data) => {
        if (!data.length) {
          setRows([]);
          setState("EMPTY");
          return;
        }

        const workspaces = await Promise.all(
          data.map((row) => phase2Request<WorkspaceSummary>(`/campaigns/${row.id}/workspace`))
        );
        setRows(workspaces);
        setState("READY");
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        setState(message.includes("UNAUTHORIZED") ? "UNAUTHORIZED" : "NETWORK_ERROR");
      });
  }, []);

  const summary = {
    total: rows.length,
    draft: rows.filter((r) => r.campaign.status === "DRAFT").length,
    ready: rows.filter((r) => r.campaign.status === "READY" || r.campaign.status === "APPROVED").length,
    launched: rows.filter((r) => r.campaign.status === "LAUNCHED").length,
    blocked: rows.filter((r) => !r.latestReadinessSnapshot?.overallReady).length
  };

  async function launchNow(id: string) {
    setLaunchingId(id);
    try {
      await phase2Request(`/campaigns/${id}/launch`, { method: "POST" });
      const refreshed = await phase2Request<WorkspaceSummary>(`/campaigns/${id}/workspace`);
      setRows((prev) => prev.map((r) => (r.campaign.id === id ? refreshed : r)));
    } finally {
      setLaunchingId(null);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between" }}>
        <h1 style={{ margin: 0 }}>Campaigns</h1>
        <Link href="/app/campaigns/new">Create campaign</Link>
      </header>

      {state === "READY" && (
        <section style={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(120px, 1fr))", gap: 8 }}>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>{summary.total}</strong><div>Total</div></div>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>{summary.draft}</strong><div>Draft</div></div>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>{summary.ready}</strong><div>Ready</div></div>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>{summary.launched}</strong><div>Launch accepted</div></div>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>{summary.blocked}</strong><div>Readiness blocked</div></div>
          <div style={{ border: "1px solid #e5e7eb", padding: 8, borderRadius: 8 }}><strong>—</strong><div>Provider warnings</div></div>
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
              <th style={{ textAlign: "left" }}>Daily target</th>
              <th style={{ textAlign: "left" }}>Dispatch days</th>
              <th style={{ textAlign: "left" }}>Substrate</th>
              <th style={{ textAlign: "left" }}>Readiness</th>
              <th style={{ textAlign: "left" }}>Latest launch</th>
              <th style={{ textAlign: "left" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.campaign.id}>
                <td>{row.campaign.campaignName}</td>
                <td>
                  {row.campaign.status === "LAUNCHED" ? "Launch accepted (runtime activation pending future phase)" : row.campaign.status}
                </td>
                <td>{row.campaign.laneMode ?? "—"}</td>
                <td>{row.campaign.dispatchSchedule?.dailyDispatchTarget ?? "—"}</td>
                <td>{row.campaign.dispatchSchedule?.dispatchDaysJson?.join(", ") ?? "—"}</td>
                <td>{row.campaign.substrateSnapshots?.[0]?.completenessStatus ?? "INCOMPLETE"}</td>
                <td>{row.latestReadinessSnapshot?.overallReady ? "READY" : "BLOCKED"}</td>
                <td>{row.latestLaunchRecord?.status ?? "—"}</td>
                <td>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <Link href={`/app/campaigns/${row.campaign.id}`}>open workspace</Link>
                    <button
                      onClick={() => launchNow(row.campaign.id)}
                      disabled={!row.latestReadinessSnapshot?.overallReady || launchingId === row.campaign.id || row.campaign.status === "LAUNCHED"}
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

      <p>Pause/unpause runtime controls are intentionally hidden in Phase 3.</p>
    </section>
  );
}

