"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { phase2Request, type UiState } from "./_lib/phase2-api";

type DashboardRow = {
  id: string;
  campaignName: string;
  status: string;
  laneMode?: string | null;
  launchStatus?: string;
  activationStatus?: string;
  candidatePoolReadyCount?: number;
  activeEnrollmentCount?: number;
  sentDispatchCount?: number;
  failedDispatchCount?: number;
};

type DashboardPayload = {
  totalCampaigns: number;
  draftCampaigns: number;
  readyCampaigns: number;
  launchedCampaigns?: number;
  activeCampaigns?: number;
  pausedCampaigns?: number;
  totalReadyCandidates?: number;
  totalSentToday?: number;
  totalFailedDispatchesToday?: number;
  rows: DashboardRow[];
};

async function logout(): Promise<void> {
  await phase2Request("/auth/logout", { method: "POST" });
}

export default function AdminAppPage() {
  const [state, setState] = useState<UiState>("LOADING");
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [actionState, setActionState] = useState<Record<string, "idle" | "loading" | "success" | "error">>({});

  async function loadDashboard() {
    try {
      const payload = await phase2Request<DashboardPayload>("/campaigns/dashboard");
      setData(payload);
      setState(payload.rows.length === 0 ? "EMPTY" : "READY");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setState(message.includes("UNAUTHORIZED") ? "UNAUTHORIZED" : "NETWORK_ERROR");
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  const actionDisabledReason = useMemo(
    () => ({
      launch: "Launch is only available when campaign status is APPROVED.",
      pause: "Pause is only available when campaign status is ACTIVE.",
      unpause: "Unpause is only available when campaign status is PAUSED."
    }),
    []
  );

  async function invokeCampaignAction(campaignId: string, action: "launch" | "pause" | "unpause") {
    const key = `${campaignId}:${action}`;
    setActionState((prev) => ({ ...prev, [key]: "loading" }));
    try {
      const endpoint = action === "launch" ? `/campaigns/${campaignId}/launch` : `/campaigns/${campaignId}/${action}`;
      await phase2Request(endpoint, { method: "POST" });
      setActionState((prev) => ({ ...prev, [key]: "success" }));
      await loadDashboard();
    } catch {
      setActionState((prev) => ({ ...prev, [key]: "error" }));
    }
  }

  return (
    <section style={{ maxWidth: 1280, margin: "0 auto", border: "1px solid #e5e7eb", borderRadius: 12, padding: 20 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <h1 style={{ margin: 0 }}>Campaign Runtime Dashboard</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/app/campaigns/new">Create campaign</Link>
          <button
            onClick={async () => {
              try {
                await logout();
              } finally {
                window.location.href = "/login";
              }
            }}
          >
            Logout
          </button>
        </div>
      </header>

      <p style={{ marginTop: 12 }}>Runtime operations view. Reply and Telegram features are not operational in this dashboard.</p>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: 12, marginBottom: 16 }}>
        {[
          ["Total campaigns", data?.totalCampaigns],
          ["Ready campaigns", data?.readyCampaigns],
          ["Launched campaigns", data?.launchedCampaigns],
          ["Active campaigns", data?.activeCampaigns],
          ["Paused campaigns", data?.pausedCampaigns],
          ["Total ready candidates", data?.totalReadyCandidates],
          ["Total sent today", data?.totalSentToday],
          ["Failed dispatches today", data?.totalFailedDispatchesToday]
        ].map(([label, value]) => (
          <article key={String(label)} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h3 style={{ margin: 0 }}>{label}</h3>
            <p style={{ marginBottom: 0 }}>{value ?? "—"}</p>
          </article>
        ))}
      </section>

      {state === "LOADING" && <p>Loading dashboard…</p>}
      {state === "NETWORK_ERROR" && <p>Network error. Refresh and try again.</p>}
      {state === "UNAUTHORIZED" && <p>Unauthorized. Redirecting to login…</p>}
      {state === "EMPTY" && <p>No campaigns yet.</p>}

      {state === "READY" && data ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1200 }}>
            <thead>
              <tr>
                {[
                  "campaign name",
                  "status",
                  "lane mode",
                  "ready candidates",
                  "active enrollments",
                  "sent",
                  "failed",
                  "latest launch/activation",
                  "actions"
                ].map((heading) => (
                  <th key={heading} style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb", padding: 8 }}>
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => {
                const launchKey = `${row.id}:launch`;
                const pauseKey = `${row.id}:pause`;
                const unpauseKey = `${row.id}:unpause`;
                const canLaunch = row.status === "APPROVED";
                const canPause = row.status === "ACTIVE";
                const canUnpause = row.status === "PAUSED";

                return (
                  <tr key={row.id} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{row.campaignName}</td>
                    <td style={{ padding: 8 }}>{row.status}</td>
                    <td style={{ padding: 8 }}>{row.laneMode ?? "—"}</td>
                    <td style={{ padding: 8 }}>{row.candidatePoolReadyCount ?? 0}</td>
                    <td style={{ padding: 8 }}>{row.activeEnrollmentCount ?? 0}</td>
                    <td style={{ padding: 8 }}>{row.sentDispatchCount ?? 0}</td>
                    <td style={{ padding: 8 }}>{row.failedDispatchCount ?? 0}</td>
                    <td style={{ padding: 8 }}>{`${row.launchStatus ?? "NONE"} / ${row.activationStatus ?? "NONE"}`}</td>
                    <td style={{ padding: 8 }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        <Link href={`/app/campaigns/${row.id}`}>open workspace</Link>
                        <button disabled={!canLaunch || actionState[launchKey] === "loading"} onClick={() => invokeCampaignAction(row.id, "launch")}>launch</button>
                        {!canLaunch ? <small>{actionDisabledReason.launch}</small> : null}
                        <button disabled={!canPause || actionState[pauseKey] === "loading"} onClick={() => invokeCampaignAction(row.id, "pause")}>pause</button>
                        {!canPause ? <small>{actionDisabledReason.pause}</small> : null}
                        <button disabled={!canUnpause || actionState[unpauseKey] === "loading"} onClick={() => invokeCampaignAction(row.id, "unpause")}>unpause</button>
                        {!canUnpause ? <small>{actionDisabledReason.unpause}</small> : null}
                        {[launchKey, pauseKey, unpauseKey].map((k) =>
                          actionState[k] && actionState[k] !== "idle" ? (
                            <small key={k}>
                              {actionState[k] === "loading" ? "Working..." : actionState[k] === "success" ? "Success" : "Error"}
                            </small>
                          ) : null
                        )}
                      </div>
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

