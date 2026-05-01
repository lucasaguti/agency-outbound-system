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
  const [confirmOpen, setConfirmOpen] = useState(false);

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
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setState(message.includes("UNAUTHORIZED") ? "UNAUTHORIZED" : "NETWORK_ERROR");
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

