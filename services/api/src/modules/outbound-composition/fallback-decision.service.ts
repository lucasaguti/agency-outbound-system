import { Injectable } from "@nestjs/common";
import type { CompositionContextEnvelope } from "@repo/contracts";

@Injectable()
export class FallbackDecisionService {
  decide(input: {
    envelope: CompositionContextEnvelope;
    reason: string;
    malformedOutput: boolean;
    hardBlocker: boolean;
    noTemplatePath: boolean;
  }): {
    fallbackAction: "NONE" | "DETERMINISTIC_FALLBACK" | "REVIEW_REQUIRED" | "HARD_FAIL";
    fallbackReason: string | null;
    reviewRequired: boolean;
    reviewReason: string | null;
  } {
    const campaignContext = input.envelope.campaignContext as Record<string, unknown>;
    const allowDeterministicFallback = campaignContext.allowDeterministicFallback === true;

    if (input.hardBlocker || input.noTemplatePath) {
      return {
        fallbackAction: "HARD_FAIL",
        fallbackReason: input.reason,
        reviewRequired: false,
        reviewReason: null
      };
    }

    if (allowDeterministicFallback) {
      return {
        fallbackAction: "DETERMINISTIC_FALLBACK",
        fallbackReason: input.reason,
        reviewRequired: false,
        reviewReason: null
      };
    }

    if (input.envelope.safetyContext.reviewRequiredOnFailure || input.malformedOutput) {
      return {
        fallbackAction: "REVIEW_REQUIRED",
        fallbackReason: input.reason,
        reviewRequired: true,
        reviewReason: input.reason
      };
    }

    return {
      fallbackAction: "NONE",
      fallbackReason: null,
      reviewRequired: false,
      reviewReason: null
    };
  }
}

