"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { phase2Request, type UiState } from "../../_lib/phase2-api";

type Workspace = any;
type RuntimePayload = any;
type DispatchListPayload = { rows: any[]; total: number; page: number; pageSize: number };
type ReplenishmentSummary = any;
type ReplenishmentRunsPayload = { rows: any[]; page: number; pageSize: number };

export default function CampaignWorkspacePage() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id ?? "");

  const [state, setState] = useState<UiState>("LOADING");
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [runtime, setRuntime] = useState<RuntimePayload | null>(null);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [replenishment, setReplenishment] = useState<ReplenishmentSummary | null>(null);
  const [replenishmentRuns, setReplenishmentRuns] = useState<ReplenishmentRunsPayload>({ rows: [], page: 1, pageSize: 25 });
  const [replenishmentError, setReplenishmentError] = useState<string | null>(null);
  const [retryingReplenishment, setRetryingReplenishment] = useState(false);
  const [saving, setSaving] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [unpausing, setUnpausing] = useState(false);

  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [dispatchLoading, setDispatchLoading] = useState(false);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [dispatchList, setDispatchList] = useState<DispatchListPayload>({ rows: [], total: 0, page: 1, pageSize: 25 });
  const [dispatchStatusFilter, setDispatchStatusFilter] = useState<string>("ALL");

  const [selectedDispatchJob, setSelectedDispatchJob] = useState<any | null>(null);
  const [selectedDispatchError, setSelectedDispatchError] = useState<string | null>(null);

  async function loadWorkspace() {
    if (!id) return;
    try {
      const data = await phase2Request<Workspace>(`/campaigns/${id}/workspace`);
      setWorkspace(data);
      setState("READY");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setState(message.includes("UNAUTHORIZED") ? "UNAUTHORIZED" : "NETWORK_ERROR");
    }
  }

  async function loadRuntime() {
    if (!id) return;
    try {
      const data = await phase2Request<RuntimePayload>(`/campaigns/${id}/runtime`);
      setRuntime(data);
      setRuntimeError(null);
    } catch (error) {
      setRuntimeError(error instanceof Error ? error.message : String(error));
    }
  }

  async function loadReplenishment() {
    if (!id) return;
    try {
      const [summary, runs] = await Promise.all([
        phase2Request<ReplenishmentSummary>(`/campaigns/${id}/replenishment`),
        phase2Request<ReplenishmentRunsPayload>(`/campaigns/${id}/replenishment-runs?page=1&pageSize=25`)
      ]);
      setReplenishment(summary);
      setReplenishmentRuns(runs);
      setReplenishmentError(null);
    } catch (error) {
      setReplenishmentError(error instanceof Error ? error.message : String(error));
    }
  }

  async function loadDispatchJobs() {
    if (!id) return;
    setDispatchLoading(true);
    try {
      const data = await phase2Request<DispatchListPayload>(`/campaigns/${id}/dispatch-jobs?page=1&pageSize=50`);
      setDispatchList(data);
      setDispatchError(null);
    } catch (error) {
      setDispatchError(error instanceof Error ? error.message : String(error));
    } finally {
      setDispatchLoading(false);
    }
  }

  async function loadDispatchJob(dispatchJobId: string) {
    setSelectedDispatchError(null);
    try {
      const data = await phase2Request<any>(`/dispatch-jobs/${dispatchJobId}`);
      setSelectedDispatchJob(data);
    } catch (error) {
      setSelectedDispatchError(error instanceof Error ? error.message : String(error));
    }
  }

  useEffect(() => {
    void (async () => {
      await Promise.all([loadWorkspace(), loadRuntime()]);
      await loadReplenishment();
    })();
  }, [id]);

  const readiness = workspace?.latestReadinessSnapshot;
  const checks = workspace?.latestReadinessChecks ?? [];
  const overallReady = Boolean(readiness?.overallReady);
  const campaignStatus = String(workspace?.campaign?.status ?? "");

  const canLaunch = campaignStatus === "APPROVED" && overallReady;
  const canPause = campaignStatus === "ACTIVE";
  const canUnpause = campaignStatus === "PAUSED";

  async function launchCampaign() {
    setLaunching(true);
    try {
      await phase2Request(`/campaigns/${id}/launch`, { method: "POST" });
      await Promise.all([loadWorkspace(), loadRuntime()]);
    } finally {
      setLaunching(false);
    }
  }

  async function pauseCampaign() {
    setPausing(true);
    try {
      await phase2Request(`/campaigns/${id}/pause`, { method: "POST" });
      await Promise.all([loadWorkspace(), loadRuntime(), dispatchOpen ? loadDispatchJobs() : Promise.resolve()]);
    } finally {
      setPausing(false);
    }
  }

  async function unpauseCampaign() {
    setUnpausing(true);
    try {
      await phase2Request(`/campaigns/${id}/unpause`, { method: "POST" });
      await Promise.all([loadWorkspace(), loadRuntime(), dispatchOpen ? loadDispatchJobs() : Promise.resolve()]);
    } finally {
      setUnpausing(false);
    }
  }

  const filteredDispatchJobs = useMemo(() => {
    if (dispatchStatusFilter === "ALL") return dispatchList.rows;
    return dispatchList.rows.filter((row) => String(row.status) === dispatchStatusFilter);
  }, [dispatchList.rows, dispatchStatusFilter]);

  const runtimeSummary = runtime?.runtimeSummary;
  const dispatchEvents = selectedDispatchJob?.dispatchEvents ?? [];
  const attempts = selectedDispatchJob?.sendGridAttempts ?? [];
  const artifact = selectedDispatchJob?.messageArtifact ?? null;

  const laneMode = String(workspace?.campaign?.laneMode ?? "");
  const latestRun = replenishment?.latestRun;
  const latestEvaluation = replenishment?.latestEvaluation;
  const poolSufficiency = replenishment?.poolSufficiency;
  const retryEnabled = latestRun?.status === "FAILED";

  async function retryFailedReplenishmentRun() {
    setRetryingReplenishment(true);
    try {
      await phase2Request(`/campaigns/${id}/replenishment/retry`, { method: "POST" });
      await loadReplenishment();
    } finally {
      setRetryingReplenishment(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 16, maxWidth: 1200 }}>
      <h1 style={{ margin: 0 }}>Campaign workspace runtime</h1>
      {state === "LOADING" && <p>Loading…</p>}
      {state === "UNAUTHORIZED" && <p>Unauthorized.</p>}
      {state === "NETWORK_ERROR" && <p>Network error.</p>}

      {state === "READY" && workspace?.campaign ? (
        <>
          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Launch panel</h2>
            <p>Status: <strong>{campaignStatus || "UNKNOWN"}</strong></p>
            <p>Overall ready: <strong>{overallReady ? "YES" : "NO"}</strong></p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button onClick={launchCampaign} disabled={!canLaunch || launching}>{launching ? "Launching..." : "Launch"}</button>
              <button onClick={pauseCampaign} disabled={!canPause || pausing}>{pausing ? "Pausing..." : "Pause"}</button>
              <button onClick={unpauseCampaign} disabled={!canUnpause || unpausing}>{unpausing ? "Unpausing..." : "Unpause"}</button>
              <button
                onClick={async () => {
                  setDispatchOpen((v) => !v);
                  if (!dispatchOpen) await loadDispatchJobs();
                }}
                disabled={dispatchLoading}
              >
                {dispatchOpen ? "Hide dispatch jobs" : "View dispatch jobs"}
              </button>
            </div>
            {!canLaunch && <small>Launch requires APPROVED campaign and passing readiness checks.</small>}
            {!canPause && <small>Pause is only available when campaign is ACTIVE.</small>}
            {!canUnpause && <small>Unpause is only available when campaign is PAUSED.</small>}
            <details>
              <summary>Readiness checks</summary>
              <ul>
                {checks.map((check: any) => (
                  <li key={check.id ?? `${check.groupKey}-${check.checkKey}-${check.orderIndex}`}>
                    [{check.groupKey}] {check.checkKey}: {check.status} — {check.message}
                  </li>
                ))}
              </ul>
            </details>
          </section>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Activation panel</h2>
            {runtimeError ? <p style={{ color: "#b91c1c" }}>Runtime load failed: {runtimeError}</p> : null}
            <p>Latest launch: {runtime?.latestLaunchRecord?.status ?? "NONE"}</p>
            <p>Activation: {runtime?.latestActivationRecord?.status ?? "NONE"}</p>
            {String(runtime?.latestActivationRecord?.status ?? "") === "FAILED" ? (
              <p style={{ color: "#b91c1c" }}>
                Activation failed: {runtime?.latestActivationRecord?.failureReason ?? "unknown"}. Next action: fix readiness/provider blockers and relaunch.
              </p>
            ) : null}
          </section>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Dispatch health panel</h2>
            <p>Queued: <strong>{runtimeSummary?.queuedDispatchJobs ?? 0}</strong></p>
            <p>Ready to send: <strong>{runtimeSummary?.readyToSendDispatchJobs ?? 0}</strong></p>
            <p>Sent: <strong>{runtimeSummary?.sentDispatchJobs ?? 0}</strong></p>
            <p>Failed: <strong>{runtimeSummary?.failedDispatchJobs ?? 0}</strong></p>
            <p>Last sent at: {runtimeSummary?.lastSentAt ? new Date(runtimeSummary.lastSentAt).toLocaleString() : "—"}</p>
            {(runtimeSummary?.failedDispatchJobs ?? 0) > 0 ? <small>Provider/config blockers may exist. Inspect failed jobs and attempts below.</small> : null}
          </section>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Candidate pool summary panel</h2>
            <p>Ready candidates: <strong>{runtimeSummary?.readyCandidateCount ?? 0}</strong></p>
            <p>Active enrollments: <strong>{runtimeSummary?.activeEnrollmentCount ?? 0}</strong></p>
            <p>Total enrollments: <strong>{runtimeSummary?.totalEnrollments ?? 0}</strong></p>
          </section>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Activity feed panel</h2>
            <p>Latest planning run: {runtime?.latestPlanningRun?.status ?? "NONE"}</p>
            <p>Last runtime event at: {runtimeSummary?.lastEventAt ? new Date(runtimeSummary.lastEventAt).toLocaleString() : "—"}</p>
            <p style={{ opacity: 0.75 }}>Replies and Telegram are not available in this workspace runtime view.</p>
          </section>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Weekly Replenishment</h2>
            {replenishmentError ? <p style={{ color: "#b91c1c" }}>Replenishment load failed: {replenishmentError}</p> : null}
            {laneMode === "A" ? <p>Weekly replenishment not applicable for lane A.</p> : null}
            {laneMode === "DUAL" ? <p>Weekly replenishment uses lane B only. CSV is not reprocessed after launch.</p> : null}
            {campaignStatus === "PAUSED" ? <p>Replenishment paused while campaign is paused.</p> : null}

            {laneMode !== "A" ? (
              <>
                <p>Enabled: <strong>{replenishment?.profile?.isEnabled ? "YES" : "NO"}</strong></p>
                <p>Lane source: <strong>{replenishment?.profile?.applicableLaneSource ?? "B"}</strong></p>
                <p>Weekly required candidates: <strong>{poolSufficiency?.weeklyRequiredCandidates ?? replenishment?.profile?.weeklyRequiredCandidates ?? "—"}</strong></p>
                <p>Target pool size: <strong>{poolSufficiency?.targetPoolSize ?? replenishment?.profile?.targetPoolSize ?? "—"}</strong></p>
                <p>Current READY count: <strong>{poolSufficiency?.readyCandidateCount ?? "—"}</strong></p>
                <p>Current deficit: <strong>{poolSufficiency?.deficitCount ?? latestEvaluation?.deficitCount ?? "—"}</strong></p>
                <p>Next scheduled replenishment: <strong>{replenishment?.nextScheduledAt ? new Date(replenishment.nextScheduledAt).toLocaleString() : "—"}</strong></p>
                <p>Latest run result: <strong>{latestRun?.status ?? "NONE"}</strong></p>
                <p>Skip/failure reason: <strong>{latestRun?.skipReason ?? latestRun?.failureReason ?? latestEvaluation?.skipReason ?? "—"}</strong></p>
                {retryEnabled ? (
                  <button onClick={retryFailedReplenishmentRun} disabled={retryingReplenishment}>
                    {retryingReplenishment ? "Retrying..." : "Retry failed run"}
                  </button>
                ) : null}
              </>
            ) : null}

            <h3 style={{ marginBottom: 0 }}>Replenishment history</h3>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 960 }}>
                <thead>
                  <tr>
                    {[
                      "week",
                      "status",
                      "requested",
                      "inserted",
                      "rejected",
                      "suppressed",
                      "reason",
                      "completed"
                    ].map((h) => (
                      <th key={h} style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb", padding: 8 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(replenishmentRuns.rows ?? []).map((row: any) => (
                    <tr key={row.id}>
                      <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>
                        {row.weekStartAt ? new Date(row.weekStartAt).toLocaleDateString() : "—"} - {row.weekEndAt ? new Date(row.weekEndAt).toLocaleDateString() : "—"}
                      </td>
                      <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>{row.status ?? "—"}</td>
                      <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>{row.requestedCandidateCount ?? "—"}</td>
                      <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>{row.insertedCount ?? "—"}</td>
                      <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>{row.rejectedCount ?? "—"}</td>
                      <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>{row.suppressedCount ?? "—"}</td>
                      <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>{row.reason ?? "—"}</td>
                      <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>{row.completedAt ? new Date(row.completedAt).toLocaleString() : "—"}</td>
                    </tr>
                  ))}
                  {(replenishmentRuns.rows ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ padding: 8 }}>No replenishment runs yet.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>

          {dispatchOpen ? (
            <section style={{ border: "1px solid #111827", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
              <h2 style={{ marginTop: 0 }}>Dispatch jobs inspection</h2>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <label>Status filter</label>
                <select value={dispatchStatusFilter} onChange={(e) => setDispatchStatusFilter(e.target.value)}>
                  <option value="ALL">ALL</option>
                  <option value="QUEUED">QUEUED</option>
                  <option value="COMPOSING">COMPOSING</option>
                  <option value="READY_TO_SEND">READY_TO_SEND</option>
                  <option value="DISPATCHING">DISPATCHING</option>
                  <option value="SENT">SENT</option>
                  <option value="FAILED">FAILED</option>
                </select>
                <button onClick={loadDispatchJobs} disabled={dispatchLoading}>{dispatchLoading ? "Refreshing..." : "Retry/Refresh"}</button>
              </div>
              {dispatchError ? <p style={{ color: "#b91c1c" }}>Dispatch load failed: {dispatchError}</p> : null}
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1100 }}>
                  <thead>
                    <tr>
                      {[
                        "candidate",
                        "sequence step",
                        "scheduled time",
                        "composition state",
                        "send state",
                        "provider message id",
                        "failure reason",
                        "inspect"
                      ].map((h) => (
                        <th key={h} style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb", padding: 8 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDispatchJobs.map((row) => (
                      <tr key={row.id}>
                        <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>{row?.enrollment?.outboundCandidate?.email ?? row?.enrollment?.outboundCandidateId ?? "—"}</td>
                        <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>{row?.sequenceStepId ?? "—"}</td>
                        <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>{row?.scheduledAt ? new Date(row.scheduledAt).toLocaleString() : "—"}</td>
                        <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>{row?.compositionStatus ?? "—"}</td>
                        <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>{row?.status ?? "—"}</td>
                        <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>{row?.providerMessageId ?? "—"}</td>
                        <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>{row?.failureReason ?? "—"}</td>
                        <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>
                          <button onClick={() => loadDispatchJob(row.id)}>Inspect</button>
                        </td>
                      </tr>
                    ))}
                    {filteredDispatchJobs.length === 0 ? (
                      <tr><td colSpan={8} style={{ padding: 8 }}>No jobs for selected filter.</td></tr>
                    ) : null}
                  </tbody>
                </table>
              </div>

              {selectedDispatchError ? <p style={{ color: "#b91c1c" }}>Inspect failed: {selectedDispatchError}</p> : null}
              {selectedDispatchJob ? (
                <div style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, display: "grid", gap: 8 }}>
                  <h3 style={{ margin: 0 }}>Selected dispatch job details</h3>
                  <p>Job: {selectedDispatchJob.id}</p>
                  <details>
                    <summary>Message artifact</summary>
                    <pre style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(artifact, null, 2)}</pre>
                  </details>
                  <details>
                    <summary>SendGrid attempts</summary>
                    <pre style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(attempts, null, 2)}</pre>
                  </details>
                  <details>
                    <summary>Runtime event log</summary>
                    <pre style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(dispatchEvents, null, 2)}</pre>
                  </details>
                </div>
              ) : null}
            </section>
          ) : null}

          <section style={{ border: "1px dashed #9ca3af", borderRadius: 10, padding: 12, opacity: 0.8 }}>
            <h2 style={{ marginTop: 0 }}>Future placeholders</h2>
            <button disabled>Reply handling (future)</button>
            <button disabled style={{ marginLeft: 8 }}>Telegram alerts (future)</button>
          </section>

          {saving && <p>Saving…</p>}
        </>
      ) : null}
    </section>
  );
}

