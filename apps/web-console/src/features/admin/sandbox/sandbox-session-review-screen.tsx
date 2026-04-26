"use client";

import { DetailPageTabs } from "@/components/detail/DetailPageTabs";
import { MutationStatus } from "@/components/workflow/mutation-status";
import {
  createCampaignSandboxApi,
  type CampaignSandboxSessionRecord,
  type SandboxSignoffVerdict
} from "@/features/admin/sandbox/api/campaign-sandbox-api";
import { asArray, asObject, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { useCallback, useEffect, useMemo, useState } from "react";

type SectionKey = "overview" | "lead-set" | "copy-outputs" | "runtime-trace" | "signoff";

const SECTION_TABS: Array<{ key: SectionKey; label: string }> = [
  { key: "overview", label: "Overview" },
  { key: "lead-set", label: "Lead Set" },
  { key: "copy-outputs", label: "Copy Outputs" },
  { key: "runtime-trace", label: "Runtime Trace" },
  { key: "signoff", label: "Signoff" }
];

const SIGNOFF_VERDICTS: SandboxSignoffVerdict[] = [
  "READY_FOR_LIVE_CONSIDERATION",
  "NEEDS_COPY_REVISION",
  "NEEDS_LEAD_QUALIFICATION_CHANGES",
  "NEEDS_SYSTEM_POLICY_FIX"
];

export function SandboxSessionReviewScreen({ sessionId }: { sessionId: string }) {
  const api = useApi();
  const sandboxApi = useMemo(() => createCampaignSandboxApi(api), [api]);

  const [activeSection, setActiveSection] = useState<SectionKey>("overview");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [session, setSession] = useState<CampaignSandboxSessionRecord | null>(null);

  const [reviewerName, setReviewerName] = useState("admin-reviewer");
  const [verdict, setVerdict] = useState<SandboxSignoffVerdict>("NEEDS_COPY_REVISION");
  const [reviewNotes, setReviewNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const data = await sandboxApi.getSession(sessionId);
      setSession(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sandbox session review workspace");
    } finally {
      setLoading(false);
    }
  }, [sandboxApi, sessionId]);

  useEffect(() => {
    void load();
  }, [load]);

  const artifacts = asArray(asObject(session).artifacts);
  const leads = asArray(asObject(session).leads);
  const events = asArray(asObject(session).events);
  const queueStates = asArray(asObject(session).queueStates);

  const mockRendered = useMemo(
    () =>
      artifacts.find((row) => asString(row.artifactType, "") === "sandbox.runtime.mock-rendered-copy") ??
      ({ payload: { renders: [] } } as Record<string, unknown>),
    [artifacts]
  );
  const mockRenderedPayload = asObject(asObject(mockRendered).payload);
  const traceArtifact = useMemo(
    () =>
      artifacts.find((row) => asString(row.artifactType, "") === "sandbox.runtime.queue-transition-timeline") ??
      ({ payload: { transitions: [] } } as Record<string, unknown>),
    [artifacts]
  );
  const tracePayload = asObject(asObject(traceArtifact).payload);
  const launchChecks = useMemo(
    () => artifacts.find((row) => asString(row.artifactType, "") === "sandbox.launch-checks") ?? ({} as Record<string, unknown>),
    [artifacts]
  );
  const launchChecksPayload = asObject(asObject(launchChecks).payload);
  const requiredGroups = asArray(launchChecksPayload.requiredGroups);
  const optionalGroups = asArray(launchChecksPayload.optionalGroups);
  const leadMaterializationSummaryArtifact = useMemo(
    () =>
      artifacts.find((row) => asString(row.artifactType, "") === "sandbox.runtime.lead-materialization-summary") ??
      ({} as Record<string, unknown>),
    [artifacts]
  );
  const leadMaterializationTraceArtifact = useMemo(
    () =>
      artifacts.find((row) => asString(row.artifactType, "") === "sandbox.runtime.lead-materialization-trace") ??
      ({} as Record<string, unknown>),
    [artifacts]
  );
  const leadMaterializationSummary = asObject(asObject(leadMaterializationSummaryArtifact).payload);
  const leadMaterializationTrace = asObject(asObject(leadMaterializationTraceArtifact).payload);

  async function onSubmitSignoff() {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await sandboxApi.submitReviewState(sessionId, {
        verdict,
        reviewerName,
        notes: reviewNotes
      });
      setNotice(`Sandbox signoff saved with verdict ${verdict}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save sandbox signoff");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "grid", gap: 6 }}>
        <h1 style={{ margin: 0 }}>Sandbox review workspace</h1>
        <small>Session: {sessionId}</small>
      </header>

      <article style={{ border: "1px solid #f59e0b", background: "#fffbeb", borderRadius: 10, padding: 12 }}>
        <strong>Sandbox only — No live dispatch</strong>
        <div style={{ marginTop: 4 }}>
          This workspace is for evaluation. Copy outputs, traces, and signoff here do not trigger live provider dispatch.
        </div>
      </article>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />

      <DetailPageTabs tabs={SECTION_TABS} active={activeSection} onChange={(key) => setActiveSection(key as SectionKey)} />

      {loading ? <p>Loading sandbox workspace…</p> : null}

      {!loading && activeSection === "overview" ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
          <h2 style={{ marginTop: 0 }}>Overview</h2>
          <div>Status: {asString(asObject(session).status, "unknown")}</div>
          <div>Lead source mode: {asString(asObject(session).leadSourceMode, "unknown")}</div>
          <div>Clock mode: {asString(asObject(session).mode, "unknown")}</div>
          <div>Dispatch mode: {asString(asObject(session).dispatchMode, "NO_DISPATCH")}</div>
          <div>Artifacts: {artifacts.length}</div>
          <div>Events: {events.length}</div>
          <div>Queue state records: {queueStates.length}</div>
        </article>
      ) : null}

      {!loading && activeSection === "lead-set" ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
          <h2 style={{ marginTop: 0 }}>Lead Set</h2>
          {leads.length === 0 ? <p>No session leads available.</p> : null}
          {leads.length > 0 ? (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {leads.map((row, index) => {
                const lead = asObject(row);
                const leadJson = asObject(lead.leadJson);
                return (
                  <li key={asString(lead.id, `lead-${index}`)}>
                    {asString(leadJson.firstName, "Lead")} {asString(leadJson.lastName, "")} · {asString(leadJson.email, "no-email")} · source:
                    {asString(leadJson.sourceType, "unknown")} · quality note: {asString(leadJson.sendableStatus, "n/a")}
                  </li>
                );
              })}
            </ul>
          ) : null}

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, marginTop: 10 }}>
            <h3 style={{ marginTop: 0 }}>Lead set origin and materialization evidence</h3>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              <li>lead_readiness.materialization_state: {asString(leadMaterializationSummary.materializationStatus, "PREEXISTING_ONLY")}</li>
              <li>materializationStatus: {asString(leadMaterializationSummary.materializationStatus, "PREEXISTING_ONLY")}</li>
              <li>materializationRunId: {asString(leadMaterializationSummary.materializationRunId, "n/a")}</li>
              <li>preparedLeadCount: {String(leadMaterializationSummary.preparedLeadCount ?? 0)}</li>
              <li>
                preexisting vs materialized-at-start: {String(asObject(leadMaterializationSummary.lineageCounts).PREEXISTING_CANONICAL ?? 0)} /
                {String(asObject(leadMaterializationSummary.lineageCounts).MATERIALIZED_AT_START ?? 0)}
              </li>
              <li>
                sourcePath summary: IMPORTED={String(asObject(leadMaterializationSummary.sourcePathCounts).IMPORTED ?? 0)}, DISCOVERY=
                {String(asObject(leadMaterializationSummary.sourcePathCounts).DISCOVERY ?? 0)}, RESEARCH_MATERIALIZED_AT_START=
                {String(asObject(leadMaterializationSummary.sourcePathCounts).RESEARCH_MATERIALIZED_AT_START ?? 0)}, SYNTHETIC_INPUT=
                {String(asObject(leadMaterializationSummary.sourcePathCounts).SYNTHETIC_INPUT ?? 0)}
              </li>
              <li>provenance summary: {JSON.stringify(leadMaterializationSummary.provenanceSummary ?? null)}</li>
              <li>quality/sendability summary: {JSON.stringify(leadMaterializationSummary.sendabilityQualitySummary ?? null)}</li>
              <li>
                lead_readiness materialization reason codes: {asArray(leadMaterializationSummary.reasonCodes).map((code) => asString(code, "")).filter(Boolean).join(", ") || "none"}
              </li>
              <li>artifact links: summary=sandbox.runtime.lead-materialization-summary · trace=sandbox.runtime.lead-materialization-trace</li>
            </ul>
            <small style={{ display: "block", marginTop: 6 }}>
              Trace entries: {asArray(leadMaterializationTrace.entries).length} · capturedAt: {asString(leadMaterializationTrace.capturedAt, "n/a")}
            </small>
            <small style={{ display: "block", marginTop: 6 }}>
              This sandbox materialization evidence is advisory and aligned to the launch `lead_readiness` group; live launch authority still depends on lifecycle-gated launch checks.
            </small>
          </section>
        </article>
      ) : null}

      {!loading && activeSection === "copy-outputs" ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
          <h2 style={{ marginTop: 0 }}>Copy Outputs</h2>
          {asArray(mockRenderedPayload.renders).length === 0 ? <p>No mock rendered copy artifacts available.</p> : null}
          {asArray(mockRenderedPayload.renders).length > 0 ? (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {asArray(mockRenderedPayload.renders).map((row, index) => {
                const render = asObject(row);
                const rendered = asObject(render.rendered);
                return (
                  <li key={asString(render.leadKey, `render-${index}`)}>
                    {asString(render.leadKey, "lead")} · eligible:{String(Boolean(render.eligible))} · subject:{" "}
                    {asString(rendered.subject, "no subject")} · warning:
                    {asArray(render.reasonCodes).map((v) => asString(v)).join(", ") || "none"}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </article>
      ) : null}

      {!loading && activeSection === "runtime-trace" ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
          <h2 style={{ marginTop: 0 }}>Runtime Trace</h2>
          <div>
            <strong>Launch check status:</strong> {String(Boolean(launchChecksPayload.passed))}
          </div>
          <div>
            <strong>Required readiness groups:</strong> {requiredGroups.length} · <strong>Optional readiness groups:</strong> {optionalGroups.length}
          </div>
          <div>
            <small>
              Sandbox review uses the same required/optional readiness model as launch workspace and campaign detail, while remaining advisory-only and non-activating.
            </small>
          </div>
          <div>
            <strong>Queue transitions:</strong>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {asArray(tracePayload.transitions).map((row, index) => {
                const transition = asObject(row);
                return (
                  <li key={`${asString(transition.state, "state")}-${index}`}>
                    {asString(transition.state, "UNKNOWN")} · {asString(transition.at, "n/a")} · {asString(transition.queueKey, "sandbox.execution-clock")}
                  </li>
                );
              })}
            </ul>
          </div>
          <div>
            <strong>Event timeline:</strong> {events.length}
          </div>
        </article>
      ) : null}

      {!loading && activeSection === "signoff" ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
          <h2 style={{ marginTop: 0 }}>Signoff</h2>

          <article style={{ border: "1px solid #f59e0b", background: "#fffbeb", borderRadius: 8, padding: 10 }}>
            <strong>No live dispatch</strong>
            <div style={{ marginTop: 4 }}>Signoff indicates sandbox review outcome only and does not activate live campaign sending.</div>
          </article>

          <label style={{ display: "grid", gap: 4 }}>
            Reviewer
            <input value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} disabled={saving} />
          </label>

          <label style={{ display: "grid", gap: 4 }}>
            Verdict
            <select value={verdict} onChange={(e) => setVerdict(e.target.value as SandboxSignoffVerdict)} disabled={saving}>
              {SIGNOFF_VERDICTS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: "grid", gap: 4 }}>
            Notes
            <textarea rows={4} value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} disabled={saving} />
          </label>

          <div>
            <button type="button" onClick={() => void onSubmitSignoff()} disabled={saving || !reviewerName.trim()}>
              {saving ? "Saving…" : "Save sandbox signoff"}
            </button>
          </div>
        </article>
      ) : null}
    </section>
  );
}

