"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { phase2Request, type UiState } from "./_lib/phase2-api";

type DashboardRow = {
  id: string;
  campaignName: string;
  status: string;
  substrateCompleteness: string;
};

type DashboardPayload = {
  totalCampaigns: number;
  draftCampaigns: number;
  readyCampaigns: number;
  sendingIdentitySummary: Array<{ status: string; _count: { _all: number } }>;
  rows: DashboardRow[];
};

async function logout(): Promise<void> {
  await phase2Request("/auth/logout", { method: "POST" });
}

export default function AdminAppPage() {
  const [state, setState] = useState<UiState>("LOADING");
  const [data, setData] = useState<DashboardPayload | null>(null);

  useEffect(() => {
    let active = true;
    phase2Request<DashboardPayload>("/campaigns/dashboard")
      .then((payload) => {
        if (!active) return;
        setData(payload);
        setState(payload.rows.length === 0 ? "EMPTY" : "READY");
      })
      .catch((error) => {
        if (!active) return;
        const message = error instanceof Error ? error.message : String(error);
        if (message.includes("UNAUTHORIZED")) {
          setState("UNAUTHORIZED");
          return;
        }
        if (message.includes("VALIDATION")) {
          setState("VALIDATION_ERROR");
          return;
        }
        setState("NETWORK_ERROR");
      });
    return () => {
      active = false;
    };
  }, []);

  const sendingIdentitySummaryText = useMemo(() => {
    if (!data?.sendingIdentitySummary?.length) return "None";
    return data.sendingIdentitySummary.map((row) => `${row.status}: ${row._count._all}`).join(" · ");
  }, [data?.sendingIdentitySummary]);

  return (
    <section style={{ maxWidth: 1200, margin: "0 auto", border: "1px solid #e5e7eb", borderRadius: 12, padding: 20 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <h1 style={{ margin: 0 }}>Dashboard</h1>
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

      <p style={{ marginTop: 12 }}>Phase 2 campaign substrate dashboard.</p>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: 12, marginBottom: 16 }}>
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
          <h3 style={{ margin: 0 }}>Total campaigns</h3>
          <p style={{ marginBottom: 0 }}>{data?.totalCampaigns ?? "—"}</p>
        </article>
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
          <h3 style={{ margin: 0 }}>Draft campaigns</h3>
          <p style={{ marginBottom: 0 }}>{data?.draftCampaigns ?? "—"}</p>
        </article>
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
          <h3 style={{ margin: 0 }}>Ready campaigns</h3>
          <p style={{ marginBottom: 0 }}>{data?.readyCampaigns ?? "—"}</p>
        </article>
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
          <h3 style={{ margin: 0 }}>Sending identities</h3>
          <p style={{ marginBottom: 0 }}>{sendingIdentitySummaryText}</p>
        </article>
      </section>

      {state === "LOADING" && <p>Loading dashboard…</p>}
      {state === "NETWORK_ERROR" && <p>Network error. Refresh and try again.</p>}
      {state === "VALIDATION_ERROR" && <p>Validation error. Review request inputs.</p>}
      {state === "UNAUTHORIZED" && <p>Unauthorized. Redirecting to login…</p>}
      {state === "EMPTY" && <p>No campaigns yet. Create a campaign draft to configure substrate.</p>}

      {state === "READY" && data ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1080 }}>
            <thead>
              <tr>
                {[
                  "campaign name",
                  "status",
                  "lane mode",
                  "playbook",
                  "offer",
                  "sequence preset",
                  "geographic coverage",
                  "sending identity label/status",
                  "daily dispatch target",
                  "dispatch days summary",
                  "substrate completeness status",
                  "actions"
                ].map((heading) => (
                  <th key={heading} style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb", padding: 8 }}>
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.id} style={{ borderTop: "1px solid #f3f4f6" }}>
                  <td style={{ padding: 8 }}>{row.campaignName}</td>
                  <td style={{ padding: 8 }}>{row.status}</td>
                  <td style={{ padding: 8 }}>—</td>
                  <td style={{ padding: 8 }}>—</td>
                  <td style={{ padding: 8 }}>—</td>
                  <td style={{ padding: 8 }}>—</td>
                  <td style={{ padding: 8 }}>—</td>
                  <td style={{ padding: 8 }}>—</td>
                  <td style={{ padding: 8 }}>—</td>
                  <td style={{ padding: 8 }}>—</td>
                  <td style={{ padding: 8 }}>{row.substrateCompleteness}</td>
                  <td style={{ padding: 8 }}>
                    <Link href={`/app/campaigns/${row.id}`}>view/edit</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
