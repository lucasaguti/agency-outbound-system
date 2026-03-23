"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createOffersApi } from "@/features/admin/offers/api/offers-api";
import { asArray, asBoolean, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";

export function OfferDetailScreen({ offerId }: { offerId: string }) {
  const api = useApi();
  const offersApi = useMemo(() => createOffersApi(api), [api]);

  const [offer, setOffer] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [offerName, setOfferName] = useState("");
  const [targetOutcome, setTargetOutcome] = useState("");
  const [timeframe, setTimeframe] = useState("");
  const [mechanism, setMechanism] = useState("");
  const [differentiator, setDifferentiator] = useState("");
  const [primaryCta, setPrimaryCta] = useState("");
  const [primaryValueProposition, setPrimaryValueProposition] = useState("");
  const [riskReversalTerms, setRiskReversalTerms] = useState("");
  const [pricingModelSummary, setPricingModelSummary] = useState("");
  const [notes, setNotes] = useState("");

  const [specificOutcomePresent, setSpecificOutcomePresent] = useState(false);
  const [timeframePresent, setTimeframePresent] = useState(false);
  const [mechanismPresent, setMechanismPresent] = useState(false);
  const [differentiatorPresent, setDifferentiatorPresent] = useState(false);
  const [riskReversalPresent, setRiskReversalPresent] = useState(false);
  const [ctaLowFriction, setCtaLowFriction] = useState(false);
  const [reviewNotes, setReviewNotes] = useState("");

  const readinessReviews = asArray(offer?.readinessReviews);
  const latestReview = readinessReviews[0] ?? {};
  const latestReviewId = asString(latestReview.id, "");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const detail = await offersApi.get(offerId);
      setOffer(detail);

      const nextLatestReview = asArray(detail.readinessReviews)[0] ?? {};

      setOfferName(asString(detail.offerName, ""));
      setTargetOutcome(asString(detail.targetOutcome, ""));
      setTimeframe(asString(detail.timeframe, ""));
      setMechanism(asString(detail.mechanism, ""));
      setDifferentiator(asString(detail.differentiator, ""));
      setPrimaryCta(asString(detail.primaryCta, ""));
      setPrimaryValueProposition(asString(detail.primaryValueProposition, ""));
      setRiskReversalTerms(asString(detail.riskReversalTerms, ""));
      setPricingModelSummary(asString(detail.pricingModelSummary, ""));
      setNotes(asString(detail.notes, ""));

      setSpecificOutcomePresent(asBoolean(nextLatestReview.specificOutcomePresent));
      setTimeframePresent(asBoolean(nextLatestReview.timeframePresent));
      setMechanismPresent(asBoolean(nextLatestReview.mechanismPresent));
      setDifferentiatorPresent(asBoolean(nextLatestReview.differentiatorPresent));
      setRiskReversalPresent(asBoolean(nextLatestReview.riskReversalPresent));
      setCtaLowFriction(asBoolean(nextLatestReview.ctaLowFriction));
      setReviewNotes(asString(nextLatestReview.reviewNotes, ""));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load offer detail");
    } finally {
      setLoading(false);
    }
  }, [offersApi, offerId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function runAction(action: () => Promise<unknown>, success: string) {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(success);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function onUpdateOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction(
      () =>
        offersApi.update(offerId, {
          offerName,
          targetOutcome,
          timeframe: timeframe || undefined,
          mechanism,
          differentiator,
          primaryCta,
          primaryValueProposition,
          riskReversalTerms: riskReversalTerms || undefined,
          pricingModelSummary: pricingModelSummary || undefined,
          notes: notes || undefined
        }),
      "Offer updated."
    );
  }

  async function onCreateReadinessReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction(
      () =>
        offersApi.createReadinessReview(offerId, {
          specificOutcomePresent,
          timeframePresent,
          mechanismPresent,
          differentiatorPresent,
          riskReversalPresent,
          ctaLowFriction,
          reviewNotes: reviewNotes || undefined
        }),
      "Readiness review created."
    );
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Offer detail</h1>
        <small>
          offerId: {offerId} · <Link href="/admin/offers">Back to offers</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading offer…</p> : null}

      {!loading && offer ? (
        <>
          <form onSubmit={onUpdateOffer} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Edit offer</h2>
            <label>
              Offer name
              <input value={offerName} onChange={(e) => setOfferName(e.target.value)} required />
            </label>
            <label>
              Target outcome
              <input value={targetOutcome} onChange={(e) => setTargetOutcome(e.target.value)} required />
            </label>
            <label>
              Timeframe
              <input value={timeframe} onChange={(e) => setTimeframe(e.target.value)} />
            </label>
            <label>
              Mechanism
              <input value={mechanism} onChange={(e) => setMechanism(e.target.value)} required />
            </label>
            <label>
              Differentiator
              <input value={differentiator} onChange={(e) => setDifferentiator(e.target.value)} required />
            </label>
            <label>
              Primary CTA
              <input value={primaryCta} onChange={(e) => setPrimaryCta(e.target.value)} required />
            </label>
            <label>
              Primary value proposition
              <input value={primaryValueProposition} onChange={(e) => setPrimaryValueProposition(e.target.value)} required />
            </label>
            <label>
              Risk reversal terms
              <textarea value={riskReversalTerms} onChange={(e) => setRiskReversalTerms(e.target.value)} rows={2} />
            </label>
            <label>
              Pricing summary
              <textarea value={pricingModelSummary} onChange={(e) => setPricingModelSummary(e.target.value)} rows={2} />
            </label>
            <label>
              Notes
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
            </label>
            <button type="submit" disabled={submitting}>
              {submitting ? "Saving…" : "Save offer"}
            </button>
          </form>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Readiness review</h2>
            <div>latest review status: {asString(latestReview.reviewStatus, "PENDING")}</div>
            <div>latest review id: {asString(latestReview.id, "n/a")}</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                disabled={submitting || !latestReviewId}
                onClick={() => void runAction(() => offersApi.approveReadinessReview(latestReviewId), "Readiness review approved.")}
              >
                Approve latest review
              </button>
              <button
                type="button"
                disabled={submitting || !latestReviewId}
                onClick={() =>
                  void runAction(
                    () => offersApi.markReadinessRevisionRequired(latestReviewId),
                    "Latest review marked revision required."
                  )
                }
              >
                Mark revision required
              </button>
            </div>

            <form onSubmit={onCreateReadinessReview} style={{ display: "grid", gap: 6 }}>
              <label>
                <input type="checkbox" checked={specificOutcomePresent} onChange={(e) => setSpecificOutcomePresent(e.target.checked)} /> Specific outcome present
              </label>
              <label>
                <input type="checkbox" checked={timeframePresent} onChange={(e) => setTimeframePresent(e.target.checked)} /> Timeframe present
              </label>
              <label>
                <input type="checkbox" checked={mechanismPresent} onChange={(e) => setMechanismPresent(e.target.checked)} /> Mechanism present
              </label>
              <label>
                <input type="checkbox" checked={differentiatorPresent} onChange={(e) => setDifferentiatorPresent(e.target.checked)} /> Differentiator present
              </label>
              <label>
                <input type="checkbox" checked={riskReversalPresent} onChange={(e) => setRiskReversalPresent(e.target.checked)} /> Risk reversal present
              </label>
              <label>
                <input type="checkbox" checked={ctaLowFriction} onChange={(e) => setCtaLowFriction(e.target.checked)} /> CTA low friction
              </label>
              <label>
                Review notes
                <textarea value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} rows={3} />
              </label>
              <button type="submit" disabled={submitting}>
                {submitting ? "Submitting…" : "Create readiness review"}
              </button>
            </form>
          </article>
        </>
      ) : null}
    </section>
  );
}

