"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { phase2Request, type UiState } from "../../_lib/phase2-api";

type CampaignDetail = {
  id: string;
  campaignName: string;
  laneMode: string | null;
  dispatchSchedule?: {
    timezone: string;
    dispatchDaysJson: string[];
    dailyDispatchTarget: number;
    sendWindowStart?: string | null;
    sendWindowEnd?: string | null;
    activeDispatchDaysCount: number;
    weeklyRequiredCandidates: number;
    targetPoolSize: number;
  } | null;
  substrateSnapshots?: Array<{ completenessStatus: string; detailsJson?: { missingKeys?: string[] } | null }>;
};

export default function CampaignWorkspacePage() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id ?? "");
  const [state, setState] = useState<UiState>("LOADING");
  const [row, setRow] = useState<CampaignDetail | null>(null);

  useEffect(() => {
    if (!id) return;
    phase2Request<CampaignDetail>(`/campaigns/${id}`)
      .then((data) => {
        setRow(data);
        setState("READY");
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        setState(message.includes("UNAUTHORIZED") ? "UNAUTHORIZED" : "NETWORK_ERROR");
      });
  }, [id]);

  const latestSnapshot = row?.substrateSnapshots?.[0];
  const missingItems = latestSnapshot?.detailsJson?.missingKeys ?? [];
  const schedule = row?.dispatchSchedule;

  const planning = useMemo(() => {
    if (!schedule) return null;
    return {
      activeDispatchDaysCount: schedule.activeDispatchDaysCount,
      weeklyRequiredCandidates: schedule.weeklyRequiredCandidates,
      targetPoolSize: schedule.targetPoolSize
    };
  }, [schedule]);

  return (
    <section style={{ display: "grid", gap: 16, maxWidth: 1000 }}>
      <h1 style={{ margin: 0 }}>Campaign workspace</h1>
      {state === "LOADING" && <p>Loading…</p>}
      {state === "UNAUTHORIZED" && <p>Unauthorized.</p>}
      {state === "NETWORK_ERROR" && <p>Network error.</p>}
      {state === "READY" && row ? (
        <>
          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Section 1 — Campaign basics</h2>
            <p>Campaign name: {row.campaignName}</p>
            <p>Lane mode: {row.laneMode ?? "—"}</p>
            <p>Timezone: {schedule?.timezone ?? "—"}</p>
            <p>Dispatch days: {schedule?.dispatchDaysJson?.join(", ") ?? "—"}</p>
            <p>Daily dispatch target: {schedule?.dailyDispatchTarget ?? "—"}</p>
            <p>Send window start: {schedule?.sendWindowStart ?? "—"}</p>
            <p>Send window end: {schedule?.sendWindowEnd ?? "—"}</p>
            {planning ? (
              <div>
                <p>Planning numbers only:</p>
                <ul>
                  <li>active dispatch days count: {planning.activeDispatchDaysCount}</li>
                  <li>weekly required candidates: {planning.weeklyRequiredCandidates}</li>
                  <li>target pool size: {planning.targetPoolSize}</li>
                </ul>
              </div>
            ) : null}
          </section>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Section 2 — Required launch components</h2>
            <ul>
              <li>playbook selector</li>
              <li>offer selector</li>
              <li>sequence preset selector</li>
              <li>sequence preview/resolution state</li>
              <li>templates assignment area</li>
              <li>geographic coverage selector</li>
              <li>sending identity selector/status summary</li>
            </ul>
          </section>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Section 3 — Substrate completeness</h2>
            <p>{latestSnapshot?.completenessStatus ?? "INCOMPLETE"}</p>
            {missingItems.length > 0 ? (
              <ul>
                {missingItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p>No missing items.</p>
            )}
            <p>No launch button in Phase 2.</p>
          </section>
        </>
      ) : null}
    </section>
  );
}

