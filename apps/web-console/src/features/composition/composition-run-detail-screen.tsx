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
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [runData, historyData, timelineData] = await Promise.all([
        compositionApi.getRun(runId),
        compositionApi.getRunHistory(runId, { limit: 20 }).catch(() => []),
        observabilityApi
          .timeline({
            entityType: "outbound_composition",
            entityId: runId,
            limit: 30
          })
          .catch(() => [])
      ]);

      setRun(runData);
      setHistory(asArray(historyData).map((entry) => asObject(entry)));
      setTimeline(asArray(timelineData).map((entry) => asObject(entry)));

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

  const runData = asObject(run);
  const artifact = asObject(runData.renderedArtifact);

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
            events={timeline.map((entry) => ({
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

