"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { ActionTimeline } from "@/components/observability/action-timeline";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createCompositionApi } from "@/features/composition/api/composition-api";
import { createObservabilityApi } from "@/features/observability/api/observability-api";
import { useApi } from "@/providers/api-provider";

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((entry) => String(entry)) : [];
}

function preExecutionTone(status: string): { label: string; background: string; border: string; color: string } {
  if (status === "APPROVED_FOR_EXECUTION") {
    return { label: "approved", background: "#ecfdf5", border: "#86efac", color: "#166534" };
  }
  if (status === "REJECTED_PRE_EXECUTION") {
    return { label: "rejected", background: "#fef2f2", border: "#fecaca", color: "#991b1b" };
  }
  if (status === "EXECUTED") {
    return { label: "executed", background: "#eff6ff", border: "#bfdbfe", color: "#1d4ed8" };
  }
  return { label: "draft", background: "#fffbeb", border: "#fde68a", color: "#92400e" };
}

function isPreExecutionEvent(eventType: string): boolean {
  return (
    eventType === "outbound_composition.prompt_draft_created" ||
    eventType === "outbound_composition.prompt_pre_execution_approved" ||
    eventType === "outbound_composition.prompt_pre_execution_rejected" ||
    eventType === "outbound_composition.execution_started"
  );
}

function eventMatchesRun(event: Record<string, unknown>, runId: string): boolean {
  const payload = asObject(event.normalizedPayload);
  if (asString(payload.runId) === runId) {
    return true;
  }
  const nestedPayload = asObject(payload.payload);
  return asString(nestedPayload.sourceRunId) === runId || asString(nestedPayload.targetRunId) === runId;
}

function diffValue(current: unknown, previous: unknown): { changed: boolean; current: string; previous: string } {
  const currentText = typeof current === "string" ? current : JSON.stringify(current ?? null);
  const previousText = typeof previous === "string" ? previous : JSON.stringify(previous ?? null);
  return {
    changed: currentText !== previousText,
    current: currentText,
    previous: previousText
  };
}

type OverrideAction = "accept_deterministic_fallback" | "approve_manual_edit" | "mark_approved";

export function CompositionRunDetailScreen({
  basePath,
  runId,
  canWrite
}: {
  basePath: "/admin/composition" | "/operator/composition";
  runId: string;
  canWrite: boolean;
}) {
  const api = useApi();
  const compositionApi = useMemo(() => createCompositionApi(api), [api]);
  const observabilityApi = useMemo(() => createObservabilityApi(api), [api]);

  const [run, setRun] = useState<Record<string, unknown> | null>(null);
  const [history, setHistory] = useState<Record<string, unknown>[]>([]);
  const [timeline, setTimeline] = useState<Array<Record<string, unknown>>>([]);
  const [preview, setPreview] = useState<Record<string, unknown> | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [timelineFilter, setTimelineFilter] = useState<"all" | "run" | "preexecution">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [retryReason, setRetryReason] = useState("Retry from composition workbench");
  const [useLatestPromptVersion, setUseLatestPromptVersion] = useState(true);
  const [regenerateContext, setRegenerateContext] = useState(false);
  const [forceRerun, setForceRerun] = useState(true);

  const [overrideAction, setOverrideAction] = useState<OverrideAction>("mark_approved");
  const [overrideReason, setOverrideReason] = useState("Reviewed and approved in composition workbench");
  const [subjectRendered, setSubjectRendered] = useState("");
  const [bodyRendered, setBodyRendered] = useState("");
  const [approvalReason, setApprovalReason] = useState("Approved after pre-execution prompt review");
  const [rejectionReason, setRejectionReason] = useState("Rejected before provider handoff; prompt or risk policy requires revision");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setPreviewError(null);
    try {
      const runData = await compositionApi.getRun(runId);
      const sequenceEnrollmentId = asString((runData as Record<string, unknown>).sequenceEnrollmentId, runId);

      const [historyData, timelineData, previewData] = await Promise.all([
        compositionApi.getRunHistory(runId, { limit: 20 }).catch(() => []),
        observabilityApi
          .timeline({
            entityType: "outbound_composition",
            entityId: sequenceEnrollmentId,
            limit: 30
          })
          .catch(() => []),
        compositionApi.previewPrompt(runId).catch((err) => {
          setPreviewError(err instanceof Error ? err.message : "Preview unavailable");
          return null;
        })
      ]);

      setRun(runData);
      setHistory(asArray(historyData).map((entry) => asObject(entry)));
      setTimeline(asArray(timelineData).map((entry) => asObject(entry)));
      setPreview(previewData ? asObject(previewData) : null);

      const artifact = asObject((runData as Record<string, unknown>).renderedArtifact);
      setSubjectRendered(asString(artifact.subjectRendered));
      setBodyRendered(asString(artifact.bodyRendered));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load composition run detail");
    } finally {
      setLoading(false);
    }
  }, [compositionApi, observabilityApi, runId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onRetry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite || submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await compositionApi.retryRun(runId, {
        reason: retryReason,
        forceRerun,
        useLatestPromptVersion,
        regenerateContext
      });
      setNotice("Retry requested and recorded in evidence timeline.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to retry run");
    } finally {
      setSubmitting(false);
    }
  }

  async function onOverride(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite || submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await compositionApi.overrideRun(runId, {
        reason: overrideReason,
        action: overrideAction,
        subjectRendered: overrideAction === "approve_manual_edit" ? subjectRendered : undefined,
        bodyRendered: overrideAction === "approve_manual_edit" ? bodyRendered : undefined
      });
      setNotice("Override applied and recorded in evidence timeline.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to apply override");
    } finally {
      setSubmitting(false);
    }
  }

  async function onApprovePreExecution(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite || submitting) return;
    const currentPromptSnapshotHash = asString(asObject(run).promptSnapshotHash);
    if (!currentPromptSnapshotHash) {
      setError("Prompt snapshot hash is unavailable for this run; approval cannot proceed.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await compositionApi.approvePreExecution(runId, {
        approvalReason,
        currentPromptSnapshotHash
      });
      setNotice("Pre-execution approval recorded with timeline evidence.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve pre-execution run");
    } finally {
      setSubmitting(false);
    }
  }

  async function onRejectPreExecution(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite || submitting) return;
    const currentPromptSnapshotHash = asString(asObject(run).promptSnapshotHash);
    if (!currentPromptSnapshotHash) {
      setError("Prompt snapshot hash is unavailable for this run; rejection cannot proceed.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await compositionApi.rejectPreExecution(runId, {
        approvalReason: rejectionReason,
        currentPromptSnapshotHash
      });
      setNotice("Pre-execution rejection recorded with timeline evidence.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject pre-execution run");
    } finally {
      setSubmitting(false);
    }
  }

  const runData = asObject(run);
  const artifact = asObject(runData.renderedArtifact);
  const preExecutionStatus = asString(runData.preExecutionStatus, "DRAFT_PROMPT");
  const preExecutionBadge = preExecutionTone(preExecutionStatus);
  const approvalRequired = asBoolean(runData.approvalRequired, false);
  const riskTriggerFlags = asStringArray(runData.riskTriggerFlags);
  const approvedBy = asString(runData.approvedBy, "");
  const approvedAt = asString(runData.approvedAt, "");
  const approvalReasonValue = asString(runData.approvalReason, "");

  const filteredTimeline = useMemo(() => {
    return timeline.filter((entry) => {
      if (timelineFilter === "preexecution") {
        return isPreExecutionEvent(asString(entry.eventType));
      }
      if (timelineFilter === "run") {
        return eventMatchesRun(entry, runId);
      }
      return true;
    });
  }, [timeline, timelineFilter, runId]);

  const latestPriorApproved = useMemo(() => {
    return history.find((entry) => {
      return asString(entry.id) !== runId && asString(entry.preExecutionStatus) === "APPROVED_FOR_EXECUTION";
    });
  }, [history, runId]);

  const promptDiffRows = useMemo(() => {
    if (!latestPriorApproved) {
      return [];
    }
    const previous = asObject(latestPriorApproved);
    return [
      {
        field: "promptVersion",
        ...diffValue(runData.promptVersion, previous.promptVersion)
      },
      {
        field: "schemaVersion",
        ...diffValue(runData.schemaVersion, previous.schemaVersion)
      },
      {
        field: "compositionMode",
        ...diffValue(runData.compositionMode, previous.compositionMode)
      },
      {
        field: "promptSnapshotHash",
        ...diffValue(runData.promptSnapshotHash, previous.promptSnapshotHash)
      },
      {
        field: "riskTriggerFlags",
        ...diffValue(riskTriggerFlags, asStringArray(previous.riskTriggerFlags))
      }
    ];
  }, [latestPriorApproved, runData, riskTriggerFlags]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "grid", gap: 6 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <h1 style={{ margin: 0 }}>Composition run detail</h1>
          <Link href={`${basePath}/runs`}>Back to workbench</Link>
        </div>
        <div>
          runId: <code>{runId}</code>
        </div>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading run detail…</p> : null}

      {!loading && run ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#ffffff", padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0 }}>Run header</h2>
            <div>status: {asString(runData.status, "unknown")}</div>
            <div>
              provider/model: {asString(runData.providerName, "n/a")}/{asString(runData.providerModel, "n/a")}
            </div>
            <div>mode: {asString(runData.compositionMode, "n/a")}</div>
            <div>campaign: {asString(runData.campaignId, "n/a")}</div>
            <div>sequenceEnrollment: {asString(runData.sequenceEnrollmentId, "n/a")}</div>
            <div>createdAt: {asString(runData.createdAt, "n/a")}</div>
            <div>promptVersion: {asString(runData.promptVersion, "n/a")}</div>
            <div>schemaVersion: {asString(runData.schemaVersion, "n/a")}</div>
            <div>fallbackReason: {asString(runData.fallbackReason, "none")}</div>
            <div>reviewReason: {asString(runData.reviewReason, "none")}</div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#ffffff", padding: 12, display: "grid", gap: 8 }}>
            <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>Pre-execution checkpoint</h2>
              <span
                style={{
                  border: `1px solid ${preExecutionBadge.border}`,
                  background: preExecutionBadge.background,
                  color: preExecutionBadge.color,
                  borderRadius: 999,
                  padding: "4px 10px",
                  fontSize: 12,
                  fontWeight: 600,
                  textTransform: "uppercase"
                }}
              >
                {preExecutionBadge.label}
              </span>
            </header>

            <div style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, background: "#f9fafb" }}>
              {approvalRequired ? (
                <strong>Execution blocked until approval required conditions are resolved or approved.</strong>
              ) : (
                <strong>Approval is not required by current policy signals.</strong>
              )}
              <div style={{ marginTop: 6 }}>
                {preExecutionStatus === "REJECTED_PRE_EXECUTION"
                  ? "Rejected before provider handoff. Review timeline evidence and update prompt/risk context before re-approval."
                  : null}
                {preExecutionStatus === "APPROVED_FOR_EXECUTION"
                  ? "Approved for execution. Prompt hash is bound to this approval."
                  : null}
                {preExecutionStatus === "DRAFT_PROMPT"
                  ? "Draft prompt captured. Review risk triggers and prompt metadata before provider handoff."
                  : null}
                {preExecutionStatus === "EXECUTED" ? "Run has entered execution flow at provider handoff." : null}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
                <h3 style={{ marginTop: 0 }}>Prompt metadata</h3>
                <div>promptVersion: {asString(runData.promptVersion, "n/a")}</div>
                <div>schemaVersion: {asString(runData.schemaVersion, "n/a")}</div>
                <div>targetMode: {asString(runData.compositionMode, "n/a")}</div>
                <div>promptSnapshotHash: {asString(runData.promptSnapshotHash, "n/a")}</div>
                <div>approvalRequired: {String(approvalRequired)}</div>
              </section>

              <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
                <h3 style={{ marginTop: 0 }}>Approval metadata</h3>
                <div>approvedBy/rejectedBy: {approvedBy || "n/a"}</div>
                <div>approvedAt/rejectedAt: {approvedAt || "n/a"}</div>
                <div>reason: {approvalReasonValue || "n/a"}</div>
                <div>
                  riskTriggerFlags: {riskTriggerFlags.length > 0 ? riskTriggerFlags.join(", ") : "none"}
                </div>
              </section>
            </div>

            <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
              <h3 style={{ marginTop: 0 }}>Timeline traceability</h3>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" onClick={() => setTimelineFilter("all")}>All timeline events</button>
                <button type="button" onClick={() => setTimelineFilter("run")}>Only this run evidence</button>
                <button type="button" onClick={() => setTimelineFilter("preexecution")}>Only pre-execution events</button>
                <Link
                  href={`${basePath.startsWith("/admin") ? "/admin/system" : "/operator/system"}#runtime-timeline`}
                >
                  View timeline evidence
                </Link>
              </div>
            </section>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#ffffff", padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Prompt preview (pre-handoff)</h2>
            {!preview && !previewError ? <p style={{ margin: 0 }}>Preview unavailable.</p> : null}
            {previewError ? (
              <p style={{ margin: 0, color: "#b91c1c" }}>
                Preview degraded: {previewError}. Run metadata remains available for operational review.
              </p>
            ) : null}
            {preview ? (
              <>
                <div>prompt hash: {asString(preview.promptSnapshotHash, "n/a")}</div>
                <div>
                  risk flags: {asStringArray(preview.riskTriggerFlags).length > 0 ? asStringArray(preview.riskTriggerFlags).join(", ") : "none"}
                </div>
                <div>approvalRequired: {String(asBoolean(preview.approvalRequired, false))}</div>
                <div>preExecutionStatus: {asString(preview.preExecutionStatus, "n/a")}</div>
                <div>Prompt metadata:</div>
                <pre style={{ whiteSpace: "pre-wrap", margin: 0, background: "#f9fafb", padding: 10, borderRadius: 6 }}>
                  {JSON.stringify(asObject(preview.promptMetadata), null, 2)}
                </pre>
                <div>Resolved context summary:</div>
                <pre style={{ whiteSpace: "pre-wrap", margin: 0, background: "#f9fafb", padding: 10, borderRadius: 6 }}>
                  {JSON.stringify(asObject(preview.resolvedContextSummary), null, 2)}
                </pre>
                <div>Constraints / policy notes:</div>
                <pre style={{ whiteSpace: "pre-wrap", margin: 0, background: "#f9fafb", padding: 10, borderRadius: 6 }}>
                  {JSON.stringify(asObject(preview.constraints), null, 2)}
                </pre>
              </>
            ) : null}
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#ffffff", padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Prompt diff vs last approved snapshot</h2>
            {!latestPriorApproved ? <p style={{ margin: 0 }}>No previous approved snapshot found for this step.</p> : null}
            {latestPriorApproved ? (
              <>
                <div>Reference approved run: {asString(asObject(latestPriorApproved).id, "n/a")}</div>
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {promptDiffRows.map((row) => (
                    <li key={row.field}>
                      <strong>{row.field}</strong>: {row.changed ? "changed" : "unchanged"}
                      {row.changed ? (
                        <span>
                          {" "}
                          (current: <code>{row.current}</code>, previous: <code>{row.previous}</code>)
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#ffffff", padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Output preview</h2>
            <div>
              <strong>Subject</strong>
              <div style={{ marginTop: 4 }}>{asString(artifact.subjectRendered, "—")}</div>
            </div>
            <div>
              <strong>Body</strong>
              <pre style={{ whiteSpace: "pre-wrap", marginTop: 4, background: "#f9fafb", padding: 10, borderRadius: 6 }}>
                {asString(artifact.bodyRendered, "—")}
              </pre>
            </div>
          </article>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#ffffff", padding: 12, display: "grid", gap: 8 }}>
              <h2 style={{ marginTop: 0 }}>Prompt and validation metadata</h2>
              <div>guardrailOutcome: {asString(artifact.guardrailOutcome, "n/a")}</div>
              <div>reviewRequired: {String(asBoolean(artifact.reviewRequired, false))}</div>
              <div>warnings: {asArray(artifact.compositionWarnings).map((entry) => String(entry)).join(", ") || "none"}</div>
              <div>factUsageSummary:</div>
              <pre style={{ whiteSpace: "pre-wrap", margin: 0, background: "#f9fafb", padding: 10, borderRadius: 6 }}>
                {JSON.stringify(artifact.factUsageSummary ?? {}, null, 2)}
              </pre>
            </article>

            <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#ffffff", padding: 12, display: "grid", gap: 8 }}>
              <h2 style={{ marginTop: 0 }}>Retry history</h2>
              {history.length === 0 ? <p style={{ margin: 0 }}>No prior retries found.</p> : null}
              {history.length > 0 ? (
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {history.map((entry, index) => (
                    <li key={asString(entry.id, `history-${index}`)}>
                      {asString(entry.createdAt, "n/a")} · {asString(entry.status, "unknown")} · provider:
                      {asString(entry.providerName, "n/a")}/{asString(entry.providerModel, "n/a")}
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
          </div>

          <ActionTimeline
            title="Composition run evidence timeline"
            events={filteredTimeline.map((entry) => ({
              id: asString(entry.id, ""),
              entityType: asString(entry.entityType, ""),
              entityId: asString(entry.entityId, ""),
              eventType: asString(entry.eventType, ""),
              eventSource: asString(entry.eventSource, ""),
              timestamp: asString(entry.timestamp, ""),
              normalizedPayload: asObject(entry.normalizedPayload)
            }))}
            emptyMessage="No composition evidence events recorded yet."
          />

          {!canWrite ? (
            <article style={{ border: "1px solid #fde68a", borderRadius: 10, background: "#fffbeb", padding: 12 }}>
              <h2 style={{ marginTop: 0 }}>Read-only access</h2>
              <p style={{ marginBottom: 0 }}>Retry and override actions are restricted to admin users in this phase.</p>
            </article>
          ) : null}

          {canWrite ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <form
                onSubmit={onApprovePreExecution}
                style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#ffffff", padding: 12, display: "grid", gap: 8 }}
              >
                <h2 style={{ marginTop: 0, marginBottom: 0 }}>Approve pre-execution</h2>
                <p style={{ margin: 0 }}>Approval required because policy triggers may block direct handoff.</p>
                <label>
                  Approval reason
                  <br />
                  <textarea value={approvalReason} onChange={(e) => setApprovalReason(e.target.value)} rows={3} required disabled={submitting} />
                </label>
                <button type="submit" disabled={submitting}>
                  {submitting ? "Submitting…" : "Approve pre-execution"}
                </button>
              </form>

              <form
                onSubmit={onRejectPreExecution}
                style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#ffffff", padding: 12, display: "grid", gap: 8 }}
              >
                <h2 style={{ marginTop: 0, marginBottom: 0 }}>Reject pre-execution</h2>
                <p style={{ margin: 0 }}>Rejected before provider handoff until prompt/risk conditions are corrected.</p>
                <label>
                  Rejection reason
                  <br />
                  <textarea value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} rows={3} required disabled={submitting} />
                </label>
                <button type="submit" disabled={submitting}>
                  {submitting ? "Submitting…" : "Reject pre-execution"}
                </button>
              </form>
            </div>
          ) : null}

          {canWrite ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <form onSubmit={onRetry} style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#ffffff", padding: 12, display: "grid", gap: 8 }}>
                <h2 style={{ marginTop: 0, marginBottom: 0 }}>Retry run</h2>
                <label>
                  Reason
                  <br />
                  <textarea value={retryReason} onChange={(e) => setRetryReason(e.target.value)} rows={3} required disabled={submitting} />
                </label>
                <label>
                  <input type="checkbox" checked={forceRerun} onChange={(e) => setForceRerun(e.target.checked)} disabled={submitting} /> Force rerun
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={useLatestPromptVersion}
                    onChange={(e) => setUseLatestPromptVersion(e.target.checked)}
                    disabled={submitting}
                  />{" "}
                  Use latest prompt version
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={regenerateContext}
                    onChange={(e) => setRegenerateContext(e.target.checked)}
                    disabled={submitting}
                  />{" "}
                  Regenerate personalization context
                </label>
                <button type="submit" disabled={submitting}>
                  {submitting ? "Submitting…" : "Retry run"}
                </button>
              </form>

              <form onSubmit={onOverride} style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#ffffff", padding: 12, display: "grid", gap: 8 }}>
                <h2 style={{ marginTop: 0, marginBottom: 0 }}>Override run</h2>
                <label>
                  Action
                  <br />
                  <select value={overrideAction} onChange={(e) => setOverrideAction(e.target.value as OverrideAction)} disabled={submitting}>
                    <option value="mark_approved">mark_approved</option>
                    <option value="accept_deterministic_fallback">accept_deterministic_fallback</option>
                    <option value="approve_manual_edit">approve_manual_edit</option>
                  </select>
                </label>
                <label>
                  Reason
                  <br />
                  <textarea value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} rows={3} required disabled={submitting} />
                </label>
                {overrideAction === "approve_manual_edit" ? (
                  <>
                    <label>
                      Subject
                      <br />
                      <input value={subjectRendered} onChange={(e) => setSubjectRendered(e.target.value)} disabled={submitting} />
                    </label>
                    <label>
                      Body
                      <br />
                      <textarea value={bodyRendered} onChange={(e) => setBodyRendered(e.target.value)} rows={6} disabled={submitting} />
                    </label>
                  </>
                ) : null}
                <button type="submit" disabled={submitting}>
                  {submitting ? "Submitting…" : "Apply override"}
                </button>
              </form>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

