"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { phase2Request, type UiState } from "../../_lib/phase2-api";

type Workspace = any;

export default function CampaignWorkspacePage() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id ?? "");

  const [state, setState] = useState<UiState>("LOADING");
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [saving, setSaving] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [runningPopulation, setRunningPopulation] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pipelineError, setPipelineError] = useState<string | null>(null);
  const [pipelineStatus, setPipelineStatus] = useState<any | null>(null);
  const [candidatePreview, setCandidatePreview] = useState<any[]>([]);

  const [name, setName] = useState("");
  const [laneMode, setLaneMode] = useState<"A" | "B" | "DUAL">("DUAL");
  const [timezone, setTimezone] = useState("America/New_York");
  const [dispatchDays, setDispatchDays] = useState<string[]>([]);
  const [dailyDispatchTarget, setDailyDispatchTarget] = useState(25);

  const [playbookId, setPlaybookId] = useState("");
  const [offerId, setOfferId] = useState("");
  const [sequencePresetId, setSequencePresetId] = useState("");
  const [geographicCoverageId, setGeographicCoverageId] = useState("");
  const [sendingIdentityId, setSendingIdentityId] = useState("");

  const [csvStorageKey, setCsvStorageKey] = useState("");
  const [csvFilename, setCsvFilename] = useState("");
  const [discoveryNotes, setDiscoveryNotes] = useState("");

  async function loadWorkspace() {
    if (!id) return;
    try {
      const data = await phase2Request<Workspace>(`/campaigns/${id}/workspace`);
      setWorkspace(data);

      const c = data?.campaign;
      setName(c?.campaignName ?? "");
      setLaneMode((c?.laneMode ?? "DUAL") as "A" | "B" | "DUAL");
      setTimezone(c?.dispatchSchedule?.timezone ?? "America/New_York");
      setDispatchDays(c?.dispatchSchedule?.dispatchDaysJson ?? []);
      setDailyDispatchTarget(c?.dispatchSchedule?.dailyDispatchTarget ?? 25);
      setPlaybookId(c?.playbookId ?? "");
      setOfferId(c?.offerProfileId ?? "");
      setSequencePresetId(c?.sequencePresetId ?? "");
      setGeographicCoverageId(c?.geographicCoverageId ?? "");
      setSendingIdentityId(c?.sendingIdentityId ?? "");

      setState("READY");
      await Promise.all([loadPipelineStatus(), loadCandidatePreview()]);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setState(message.includes("UNAUTHORIZED") ? "UNAUTHORIZED" : "NETWORK_ERROR");
    }
  }

  async function loadPipelineStatus() {
    if (!id) return;
    try {
      const status = await phase2Request<any>(`/campaigns/${id}/pipeline-status`);
      setPipelineStatus(status);
      setPipelineError(null);
    } catch (error) {
      setPipelineError(error instanceof Error ? error.message : String(error));
    }
  }

  async function loadCandidatePreview() {
    if (!id) return;
    try {
      const res = await phase2Request<{ rows: any[] }>(`/campaigns/${id}/candidates?page=1&pageSize=10`);
      setCandidatePreview(res?.rows ?? []);
    } catch {
      setCandidatePreview([]);
    }
  }

  useEffect(() => {
    loadWorkspace();
  }, [id]);

  const schedule = workspace?.campaign?.dispatchSchedule;
  const readiness = workspace?.latestReadinessSnapshot;
  const checks = workspace?.latestReadinessChecks ?? [];
  const overallReady = Boolean(readiness?.overallReady);

  const planning = useMemo(() => {
    if (!schedule) return null;
    return {
      activeDispatchDaysCount: schedule.activeDispatchDaysCount,
      weeklyRequiredCandidates: schedule.weeklyRequiredCandidates,
      targetPoolSize: schedule.targetPoolSize
    };
  }, [schedule]);

  function toggleDay(day: string) {
    setDispatchDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }

  async function saveBasics() {
    setSaving(true);
    try {
      await phase2Request(`/campaigns/${id}/basics`, {
        method: "PATCH",
        body: JSON.stringify({ name, laneMode, timezone, dispatchDays, dailyDispatchTarget })
      });
      await loadWorkspace();
    } finally {
      setSaving(false);
    }
  }

  async function saveComponents() {
    setSaving(true);
    try {
      await phase2Request(`/campaigns/${id}/components`, {
        method: "PATCH",
        body: JSON.stringify({ playbookId, offerId, sequencePresetId, geographicCoverageId, sendingIdentityId })
      });
      await loadWorkspace();
    } finally {
      setSaving(false);
    }
  }

  async function saveLaneInputs() {
    setSaving(true);
    try {
      await phase2Request(`/campaigns/${id}/lane-inputs`, {
        method: "PATCH",
        body: JSON.stringify({
          csvUpload:
            laneMode === "A" || laneMode === "DUAL"
              ? { storageKey: csvStorageKey, originalFilename: csvFilename }
              : undefined,
          discoveryConfig:
            laneMode === "B" || laneMode === "DUAL"
              ? { geographyModeSnapshot: "TARGETED", discoveryNotes }
              : undefined
        })
      });
      await loadWorkspace();
    } finally {
      setSaving(false);
    }
  }

  async function validateReadiness() {
    setSaving(true);
    try {
      await phase2Request(`/campaigns/${id}/validate-readiness`, { method: "POST" });
      await loadWorkspace();
    } finally {
      setSaving(false);
    }
  }

  async function launchCampaign() {
    setLaunching(true);
    try {
      await phase2Request(`/campaigns/${id}/launch`, { method: "POST" });
      setConfirmOpen(false);
      await loadWorkspace();
    } finally {
      setLaunching(false);
    }
  }

  async function runLaunchPopulation() {
    setRunningPopulation(true);
    setPipelineError(null);
    try {
      await phase2Request(`/campaigns/${id}/run-launch-population`, { method: "POST" });
      await Promise.all([loadWorkspace(), loadPipelineStatus(), loadCandidatePreview()]);
    } catch (error) {
      setPipelineError(error instanceof Error ? error.message : String(error));
    } finally {
      setRunningPopulation(false);
    }
  }

  const latestSourceRuns = pipelineStatus?.sourceRuns ?? [];
  const laneARun = latestSourceRuns.find((row: any) => row.sourceLane === "A") ?? null;
  const laneBRun = latestSourceRuns.find((row: any) => row.sourceLane === "B") ?? null;
  const latestPopulationRecord = pipelineStatus?.latestPopulationRecord ?? null;
  const poolSummary = pipelineStatus?.poolSummary ?? null;
  const canRunPopulation =
    String(workspace?.campaign?.status ?? "") === "LAUNCHED" &&
    !latestPopulationRecord &&
    !runningPopulation;

  function populationLabel() {
    if (runningPopulation) return "Launching...";
    if (pipelineError) return "Population failed";
    if (laneARun?.status === "RUNNING") return "Running Lane A normalization...";
    if (laneBRun?.status === "RUNNING") return "Running Lane B identification...";
    if ((laneARun?.status === "SUCCEEDED" || laneBRun?.status === "SUCCEEDED") && !latestPopulationRecord) return "Populating pool...";
    if (laneARun?.status === "PARTIAL" || laneBRun?.status === "PARTIAL") return "Partial completion";
    if (laneARun?.status === "FAILED" || laneBRun?.status === "FAILED") return "Population failed";
    if (latestPopulationRecord) return "Launch population complete";
    return "Launch accepted; runtime activation pending future phase";
  }

  return (
    <section style={{ display: "grid", gap: 16, maxWidth: 1000 }}>
      <h1 style={{ margin: 0 }}>Campaign workspace</h1>
      {state === "LOADING" && <p>Loading…</p>}
      {state === "UNAUTHORIZED" && <p>Unauthorized.</p>}
      {state === "NETWORK_ERROR" && <p>Network error.</p>}

      {state === "READY" && workspace?.campaign ? (
        <>
          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Section 1 — Campaign basics</h2>
            <label>Campaign name<input value={name} onChange={(e) => setName(e.target.value)} style={{ width: "100%" }} /></label>
            <label>Lane mode
              <select value={laneMode} onChange={(e) => setLaneMode(e.target.value as "A" | "B" | "DUAL")}>
                <option value="A">A</option><option value="B">B</option><option value="DUAL">DUAL</option>
              </select>
            </label>
            <label>Timezone<input value={timezone} onChange={(e) => setTimezone(e.target.value)} style={{ width: "100%" }} /></label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"].map((day) => (
                <label key={day}><input type="checkbox" checked={dispatchDays.includes(day)} onChange={() => toggleDay(day)} /> {day}</label>
              ))}
            </div>
            <label>Daily dispatch target<input type="number" min={1} value={dailyDispatchTarget} onChange={(e) => setDailyDispatchTarget(Number(e.target.value || 0))} /></label>
            {planning ? <p>Planning: {planning.activeDispatchDaysCount} active days, {planning.weeklyRequiredCandidates} weekly required, pool {planning.targetPoolSize}</p> : null}
            <button onClick={saveBasics} disabled={saving || !name.trim() || !timezone.trim() || dispatchDays.length === 0 || dailyDispatchTarget <= 0}>Save draft</button>
          </section>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Section 6 — Launch-time candidate pipeline</h2>
            <p><strong>{populationLabel()}</strong></p>
            <p>Candidate pool populated state only. Launch accepted; runtime activation pending future phase.</p>
            <ul>
              <li>Latest launch record status: {String(workspace?.campaign?.latestLaunchRecordId ? "ACCEPTED" : "NONE")}</li>
              <li>Lane A run status: {String(laneARun?.status ?? "N/A")}</li>
              <li>Lane B run status: {String(laneBRun?.status ?? "N/A")}</li>
              <li>Latest pipeline timestamp: {String(latestPopulationRecord?.createdAt ?? laneARun?.updatedAt ?? laneBRun?.updatedAt ?? "N/A")}</li>
            </ul>
            {canRunPopulation ? (
              <button onClick={runLaunchPopulation} disabled={runningPopulation}>Run launch population</button>
            ) : (
              <button disabled>{latestPopulationRecord ? "Population already completed" : "Run launch population unavailable"}</button>
            )}
            {runningPopulation && <p>Running launch population...</p>}
            {pipelineError && <p style={{ color: "#b91c1c" }}>Pipeline error: {pipelineError}</p>}
          </section>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Section 7 — Candidate pool preview</h2>
            <p>
              Ready: <strong>{poolSummary?.readyCount ?? 0}</strong> · Rejected: <strong>{poolSummary?.rejectedCount ?? 0}</strong> · Suppressed: <strong>{poolSummary?.suppressedCount ?? 0}</strong>
            </p>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb", padding: 6 }}>Organization</th>
                    <th style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb", padding: 6 }}>Role/Title</th>
                    <th style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb", padding: 6 }}>Full name</th>
                    <th style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb", padding: 6 }}>Work email</th>
                    <th style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb", padding: 6 }}>Lane</th>
                    <th style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb", padding: 6 }}>Confidence</th>
                    <th style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb", padding: 6 }}>Pool status</th>
                    <th style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb", padding: 6 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {candidatePreview.map((row) => (
                    <tr key={row.id}>
                      <td style={{ padding: 6, borderBottom: "1px solid #f3f4f6" }}>{row.accountName ?? row.websiteOrDomain ?? "—"}</td>
                      <td style={{ padding: 6, borderBottom: "1px solid #f3f4f6" }}>{row.title ?? "—"}</td>
                      <td style={{ padding: 6, borderBottom: "1px solid #f3f4f6" }}>{[row.firstName, row.lastName].filter(Boolean).join(" ") || "—"}</td>
                      <td style={{ padding: 6, borderBottom: "1px solid #f3f4f6" }}>{row.email ?? "—"}</td>
                      <td style={{ padding: 6, borderBottom: "1px solid #f3f4f6" }}>{row.sourceLane ?? "—"}</td>
                      <td style={{ padding: 6, borderBottom: "1px solid #f3f4f6" }}>{row.normalizedPayloadJson?.confidenceScore ?? "—"}</td>
                      <td style={{ padding: 6, borderBottom: "1px solid #f3f4f6" }}>{row.status ?? "—"}</td>
                      <td style={{ padding: 6, borderBottom: "1px solid #f3f4f6" }}>
                        <button disabled style={{ marginRight: 6 }}>View details</button>
                        <button disabled style={{ marginRight: 6 }}>Inspect provenance</button>
                        <button disabled>Dedupe notes</button>
                      </td>
                    </tr>
                  ))}
                  {candidatePreview.length === 0 && (
                    <tr><td colSpan={8} style={{ padding: 8 }}>No candidates available yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Section 8 — Pipeline diagnostics</h2>
            <details>
              <summary>Show diagnostics</summary>
              <ul>
                <li>Raw input count (latest lane A): {String(laneARun?.inputCount ?? 0)}</li>
                <li>Raw input count (latest lane B): {String(laneBRun?.inputCount ?? 0)}</li>
                <li>Source run metadata: {JSON.stringify((laneARun ?? laneBRun)?.diagnosticsJson ?? {}, null, 2)}</li>
                <li>Normalization run metadata: {JSON.stringify((pipelineStatus?.normalizationRuns ?? [])[0]?.diagnosticsJson ?? {}, null, 2)}</li>
                <li>Dedupe decision counts: rejected={poolSummary?.rejectedCount ?? 0}, suppressed={poolSummary?.suppressedCount ?? 0}</li>
                <li>Provenance preview: {candidatePreview[0]?.provenanceJson ? JSON.stringify(candidatePreview[0].provenanceJson) : "N/A"}</li>
              </ul>
            </details>
          </section>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Section 2 — Required launch components</h2>
            <label>Playbook ID<input value={playbookId} onChange={(e) => setPlaybookId(e.target.value)} style={{ width: "100%" }} /></label>
            <label>Offer ID<input value={offerId} onChange={(e) => setOfferId(e.target.value)} style={{ width: "100%" }} /></label>
            <label>Sequence preset ID<input value={sequencePresetId} onChange={(e) => setSequencePresetId(e.target.value)} style={{ width: "100%" }} /></label>
            <p>Sequence resolution: {workspace?.campaign?.sequenceId ? `Resolved (${workspace.campaign.sequenceId})` : "Not resolved"}</p>
            <label>Geographic coverage ID<input value={geographicCoverageId} onChange={(e) => setGeographicCoverageId(e.target.value)} style={{ width: "100%" }} /></label>
            <label>Sending identity ID<input value={sendingIdentityId} onChange={(e) => setSendingIdentityId(e.target.value)} style={{ width: "100%" }} /></label>
            <p>Manage identities: <a href="/app/sending-identities">/app/sending-identities</a></p>
            <button onClick={saveComponents} disabled={saving}>Save components</button>
          </section>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Section 3 — Lane-specific inputs</h2>
            {(laneMode === "A" || laneMode === "DUAL") && (
              <>
                <strong>Lane A CSV metadata</strong>
                <label>Storage key<input value={csvStorageKey} onChange={(e) => setCsvStorageKey(e.target.value)} style={{ width: "100%" }} /></label>
                <label>Original filename<input value={csvFilename} onChange={(e) => setCsvFilename(e.target.value)} style={{ width: "100%" }} /></label>
              </>
            )}
            {(laneMode === "B" || laneMode === "DUAL") && (
              <>
                <strong>Lane B discovery config</strong>
                <label>Discovery notes<textarea value={discoveryNotes} onChange={(e) => setDiscoveryNotes(e.target.value)} style={{ width: "100%" }} /></label>
                <p>OpenAI capability is reflected in launch-authority readiness checks below.</p>
              </>
            )}
            <button onClick={saveLaneInputs} disabled={saving}>Save lane inputs</button>
          </section>

          {(laneMode === "B" || laneMode === "DUAL") && (
            <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, opacity: 0.85 }}>
              <h2 style={{ marginTop: 0 }}>Section 4 — Candidate test placeholder</h2>
              <p>Future feature only. No execution in Phase 3.</p>
              <button disabled>Run candidate test (future)</button>
            </section>
          )}

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Section 5 — Launch readiness</h2>
            <p>Overall ready: <strong>{overallReady ? "YES" : "NO"}</strong></p>
            <ul>
              <li>Access/Auth: {String(readiness?.accessAuthReadyStatus ?? "UNKNOWN")}</li>
              <li>Substrate: {String(readiness?.campaignSubstrateReadyStatus ?? "UNKNOWN")}</li>
              <li>Lane input: {String(readiness?.laneInputReadyStatus ?? "UNKNOWN")}</li>
              <li>Sending identity: {String(readiness?.sendingIdentityReadyStatus ?? "UNKNOWN")}</li>
              <li>Launch authority: {String(readiness?.launchAuthorityReadyStatus ?? "UNKNOWN")}</li>
            </ul>
            <details>
              <summary>Show check details</summary>
              <ul>
                {checks.map((check: any) => (
                  <li key={check.id ?? `${check.groupKey}-${check.checkKey}-${check.orderIndex}`}>
                    [{check.groupKey}] {check.checkKey}: {check.status} — {check.message}
                  </li>
                ))}
              </ul>
            </details>

            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={validateReadiness} disabled={saving}>Revalidate readiness</button>
              <button onClick={() => setConfirmOpen(true)} disabled={!overallReady || launching}>Launch campaign</button>
            </div>

            {confirmOpen && (
              <div style={{ border: "1px solid #f59e0b", borderRadius: 8, padding: 10 }}>
                <p><strong>Confirm launch</strong></p>
                <p>Campaign: {name}</p>
                <p>Lane: {laneMode}</p>
                <p>Daily target: {dailyDispatchTarget}</p>
                <p>Warning: candidate population and dispatch runtime are later phases. Phase 3 launch records accepted intent only.</p>
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={launchCampaign} disabled={launching}>Confirm launch</button>
                  <button onClick={() => setConfirmOpen(false)} disabled={launching}>Cancel</button>
                </div>
              </div>
            )}
          </section>

          {saving && <p>Saving…</p>}
          {launching && <p>Submitting launch request…</p>}
        </>
      ) : null}
    </section>
  );
}

