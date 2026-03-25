"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { ProvenanceBlock } from "@/components/data-ops/provenance-block";
import { StatusBadge } from "@/components/data-ops/status-badge";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createIngestionLlmAssistApi } from "@/features/ingestion-llm-assist/api/ingestion-llm-assist-api";
import { useApi } from "@/providers/api-provider";

type OverrideAction = "approve" | "reject";

export function LlmExceptionDetailScreen({ candidateId }: { candidateId: string }) {
  const api = useApi();
  const llmApi = useMemo(() => createIngestionLlmAssistApi(api), [api]);
  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [action, setAction] = useState<OverrideAction>("approve");
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await llmApi.getContactCandidate(candidateId);
      setRecord(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load LLM exception detail");
    } finally {
      setLoading(false);
    }
  }, [candidateId, llmApi]);

  useEffect(() => {
    void load();
  }, [load]);

  async function runAssist() {
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await llmApi.runContactCandidate(candidateId);
      setNotice("LLM assist executed");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run LLM assist");
    } finally {
      setSubmitting(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await llmApi.override(candidateId, {
        action,
        reason: reason.trim() || undefined
      });
      setNotice(`Override ${action} applied`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to apply override");
    } finally {
      setSubmitting(false);
    }
  }

  const sourceBackedFacts = asObject(record?.sourceBackedFacts);
  const inferredFields = asObject(record?.inferredFields);
  const supportStatus = asObject(record?.supportStatus);
  const reviewReasons = asObject(record?.reviewReasons);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>LLM exception detail</h1>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading candidate detail…</p> : null}

      {!loading && record ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Status</h2>
            <p style={{ margin: "4px 0" }}>
              <strong>Candidate:</strong> <StatusBadge status={asString(record.status, "unknown")} />
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>LLM assist:</strong> <StatusBadge status={asString(record.llmAssistStatus, "unknown")} />
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Support status:</strong> {asString(supportStatus.status)}
            </p>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Source-backed facts</h2>
            <p style={{ margin: "4px 0" }}>
              <strong>Name:</strong> {`${asString(sourceBackedFacts.firstName, "")} ${asString(sourceBackedFacts.lastName, "")}`.trim()}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Email:</strong> {asString(sourceBackedFacts.email)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Location:</strong> {asString(sourceBackedFacts.location)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Buyer role:</strong> {asString(sourceBackedFacts.buyerRoleClassification)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Account ID:</strong> {asString(sourceBackedFacts.accountId)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Updated:</strong> {isoOrDash(record.updatedAt)}
            </p>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Inferred fields</h2>
            <p style={{ margin: "4px 0" }}>
              <strong>Suggested role:</strong> {asString(inferredFields.roleSuggested)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Fit score:</strong> {asString(String(inferredFields.fitScore))}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Summary:</strong> {asString(inferredFields.summary)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Model:</strong> {asString(inferredFields.modelName)} @ {isoOrDash(inferredFields.generatedAt)}
            </p>
          </article>

          <ProvenanceBlock value={sourceBackedFacts.sourceProvenance} />
          <ProvenanceBlock value={inferredFields.evidenceSummary} />
          <ProvenanceBlock value={supportStatus.summary} />

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Review reasons</h2>
            <p style={{ margin: "4px 0" }}>
              <strong>Review:</strong> {asString(reviewReasons.reviewReason)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Rejection:</strong> {asString(reviewReasons.rejectionReason)}
            </p>
          </article>

          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={() => void runAssist()} disabled={submitting}>
              {submitting ? "Running…" : "Run LLM assist"}
            </button>
          </div>

          <form onSubmit={onSubmit} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Allow / Deny</h2>
            <label>
              Action
              <br />
              <select value={action} onChange={(e) => setAction(e.target.value as OverrideAction)} disabled={submitting}>
                <option value="approve">approve</option>
                <option value="reject">reject</option>
              </select>
            </label>
            <label>
              Reason
              <br />
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} disabled={submitting} />
            </label>
            <div>
              <button type="submit" disabled={submitting}>
                {submitting ? "Submitting…" : "Apply decision"}
              </button>
            </div>
          </form>
        </>
      ) : null}
    </section>
  );
}

