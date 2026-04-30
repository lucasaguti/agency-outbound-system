import type { ApiRequest } from "@/lib/api-client";

export type OfferRecord = Record<string, unknown>;
export type ReadinessReviewRecord = Record<string, unknown>;

export function createOffersApi(request: ApiRequest) {
  return {
    list() {
      return request<OfferRecord[]>("/offers");
    },
    get(offerId: string) {
      return request<OfferRecord>(`/offers/${offerId}`);
    },
    create(input: {
      clientId: string;
      playbookId: string;
      offerName: string;
      offerType: "OUTCOME_BASED" | "AUDIT" | "ASSESSMENT" | "RISK_REVERSAL" | "PERFORMANCE_BASED" | "INTRO_OFFER";
      targetOutcome: string;
      mechanism: string;
      differentiator: string;
      primaryCta: string;
      primaryValueProposition: string;
      timeframe?: string;
      riskReversalTerms?: string;
      pricingModelSummary?: string;
      notes?: string;
      proofPoints?: string[];
    }) {
      return request<OfferRecord>("/offers", {
        method: "POST",
        body: input
      });
    },
    update(offerId: string, input: Record<string, unknown>) {
      return request<OfferRecord>(`/offers/${offerId}`, {
        method: "PATCH",
        body: input
      });
    },
    createReadinessReview(
      offerId: string,
      input: {
        reviewStatus?: "PENDING" | "APPROVED" | "REVISION_REQUIRED";
        specificOutcomePresent?: boolean;
        timeframePresent?: boolean;
        mechanismPresent?: boolean;
        differentiatorPresent?: boolean;
        riskReversalPresent?: boolean;
        ctaLowFriction?: boolean;
        reviewNotes?: string;
        reviewedBy?: string;
      }
    ) {
      return request<ReadinessReviewRecord>(`/offers/${offerId}/readiness-reviews`, {
        method: "POST",
        body: input
      });
    },
    updateReadinessReview(reviewId: string, input: Record<string, unknown>) {
      return request<ReadinessReviewRecord>(`/offers/readiness-reviews/${reviewId}`, {
        method: "PATCH",
        body: input
      });
    },
    approveReadinessReview(reviewId: string) {
      return request<ReadinessReviewRecord>(`/offers/readiness-reviews/${reviewId}/approve`, {
        method: "POST"
      });
    },
    markReadinessRevisionRequired(reviewId: string) {
      return request<ReadinessReviewRecord>(`/offers/readiness-reviews/${reviewId}/revision-required`, {
        method: "POST"
      });
    }
  };
}

