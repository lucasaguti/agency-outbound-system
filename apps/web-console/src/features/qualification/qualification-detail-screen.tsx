"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { ProvenanceBlock } from "@/components/data-ops/provenance-block";
import { StatusBadge } from "@/components/data-ops/status-badge";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createQualificationApi } from "@/features/qualification/api/qualification-api";
import { useApi } from "@/providers/api-provider";

type ReviewResult = "APPROVED" | "REJECTED" | "REVIEW_REQUIRED";

export function QualificationDetailScreen({ recordId }: { recordId: string }) {
  const api = useApi();
  const qualificationApi = useMemo(() => createQualificationApi(api), [api]);
  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [result, setResult] = useState<ReviewResult>("REVIEW_REQUIRED");
  const [reviewReason, setReviewReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await qualificationApi.get(recordId);
      setRecord(data);
      const nextResult = asString(data.qualificationResult, "REVIEW_REQUIRED") as ReviewResult;
      if (["APPROVED", "REJECTED", "REVIEW_REQUIRED"].includes(nextResult)) {
        setResult(nextResult);
      }
      setReviewReason(asString(data.reviewReason, "") === "—" ? "" : asString(data.reviewReason, ""));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load qualification detail");
    } finally {
      setLoading(false);
    }
  }, [qualificationApi, recordId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await qualificationApi.review(recordId, {
        qualificationResult: result,
        reviewReason: reviewReason.trim() || undefined
      });
      setNotice("Qualification review updated");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update qualification review");
    } finally {
      setSubmitting(false);
    }
  }

  const contact = asObject(record?.contact);
  const account = asObject(contact.account);
  const campaign = asObject(record?.campaign);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Qualification detail</h1>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading qualification detail…</p> : null}

      {!loading && record ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Record context</h2>
            <p style={{ margin: "4px 0" }}>
              <strong>Result:</strong> <StatusBadge status={asString(record.qualificationResult, "unknown")} />
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Contact:</strong> {`${asString(contact.firstName, "")} ${asString(contact.lastName, "")}`.trim() || asString(contact.email)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Account:</strong> {asString(account.accountName)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Campaign:</strong> {asString(campaign.campaignName, asString(record.campaignId))}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Scores:</strong> ICP {asString(String(record.icpSpecificityScore))}, fit {asString(String(record.offerFitScore))}, personalization {asString(String(record.personalizationReadinessScore))}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Review reason:</strong> {asString(record.reviewReason, asString(record.manualReviewReason, asString(record.autoApprovalReason)))}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Reviewed at/by:</strong> {isoOrDash(record.reviewedAt)} / {asString(record.reviewedBy)}
            </p>
          </article>

          <ProvenanceBlock value={record.icpMatchFlags} />
          <ProvenanceBlock value={record.suppressionFlags} />

          <form onSubmit={onSubmit} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Review action</h2>
            <label>
              Result
              <br />
              <select value={result} onChange={(e) => setResult(e.target.value as ReviewResult)} disabled={submitting}>
                <option value="REVIEW_REQUIRED">review_required</option>
                <option value="APPROVED">approved</option>
                <option value="REJECTED">rejected</option>
              </select>
            </label>
            <label>
              Review reason
              <br />
              <textarea value={reviewReason} onChange={(e) => setReviewReason(e.target.value)} rows={3} disabled={submitting} />
            </label>
            <div>
              <button type="submit" disabled={submitting}>
                {submitting ? "Submitting…" : "Apply review decision"}
              </button>
            </div>
          </form>
        </>
      ) : null}
    </section>
  );
}

