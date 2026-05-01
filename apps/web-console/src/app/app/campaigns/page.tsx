"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { phase2Request, type UiState } from "../_lib/phase2-api";

type CampaignRow = { id: string; campaignName: string; status: string };

export default function CampaignsPage() {
  const [state, setState] = useState<UiState>("LOADING");
  const [rows, setRows] = useState<CampaignRow[]>([]);

  useEffect(() => {
    phase2Request<CampaignRow[]>("/campaigns")
      .then((data) => {
        setRows(data);
        setState(data.length ? "READY" : "EMPTY");
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        setState(message.includes("UNAUTHORIZED") ? "UNAUTHORIZED" : "NETWORK_ERROR");
      });
  }, []);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between" }}>
        <h1 style={{ margin: 0 }}>Campaigns</h1>
        <Link href="/app/campaigns/new">Create campaign</Link>
      </header>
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
              <th style={{ textAlign: "left" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.campaignName}</td>
                <td>{row.status}</td>
                <td>
                  <Link href={`/app/campaigns/${row.id}`}>view/edit</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

