import { Injectable } from "@nestjs/common";
import type { CompositionContextEnvelope, OutboundComposerOutput } from "@repo/contracts";
import { ClaimPolicyGuardService } from "./claim-policy-guard.service";
import { FactUsageGuardService } from "./fact-usage-guard.service";
import { FallbackDecisionService } from "./fallback-decision.service";
import { RenderedArtifactValidator } from "./rendered-artifact-validator.service";

@Injectable()
export class CompositionSafeguardService {
  constructor(
    private readonly renderedValidator: RenderedArtifactValidator,
    private readonly factUsageGuard: FactUsageGuardService,
    private readonly claimPolicyGuard: ClaimPolicyGuardService,
    private readonly fallbackDecision: FallbackDecisionService
  ) {}

  validate(input: {
    envelope: CompositionContextEnvelope;
    output: OutboundComposerOutput;
    sourceMode: "DETERMINISTIC_TEMPLATE" | "LLM_BOUNDED_PERSONALIZATION" | "LLM_HIGH_PERSONALIZATION";
  }): {
    valid: boolean;
    guardrailOutcome: "PASS" | "WARN" | "BLOCKED";
    reviewRequired: boolean;
    reviewReason: string | null;
    fallbackAction: "NONE" | "DETERMINISTIC_FALLBACK" | "REVIEW_REQUIRED" | "HARD_FAIL";
    fallbackReason: string | null;
    blockedClaims: string[];
    suppressedFacts: string[];
    warnings: string[];
  } {
    const renderValidation = this.renderedValidator.validate(input.output, input.envelope);
    const factValidation = this.factUsageGuard.evaluate(input.envelope, input.output);
    const claimValidation = this.claimPolicyGuard.evaluate(input.envelope, input.output);

    const warnings = [...renderValidation.warnings, ...factValidation.warnings, ...claimValidation.warnings];
    const blockedClaims = [...factValidation.blockedClaims, ...claimValidation.blockedClaims];

    const malformedOutput = !renderValidation.valid;
    const hardBlocker = blockedClaims.some((entry) => entry.startsWith("banned_claim_class:"));
    const noTemplatePath = input.envelope.stepContext.selectedTemplateId === null;
    const invalid = !renderValidation.valid || !factValidation.valid || !claimValidation.valid;

    const fallback = this.fallbackDecision.decide({
      envelope: input.envelope,
      reason: this.selectPrimaryReason({ warnings, blockedClaims, malformedOutput, noTemplatePath, hardBlocker }),
      malformedOutput,
      hardBlocker,
      noTemplatePath
    });

    const campaignContext = input.envelope.campaignContext as Record<string, unknown>;
    const premiumReviewRequired =
      input.sourceMode === "LLM_HIGH_PERSONALIZATION" && campaignContext.requireHumanReviewForPremium === true;

    const reviewRequired = fallback.reviewRequired || premiumReviewRequired;
    const reviewReason = premiumReviewRequired
      ? "premium_mode_requires_human_review"
      : fallback.reviewReason;

    const guardrailOutcome = invalid ? "BLOCKED" : warnings.length > 0 ? "WARN" : "PASS";

    return {
      valid: !invalid,
      guardrailOutcome,
      reviewRequired,
      reviewReason,
      fallbackAction: fallback.fallbackAction,
      fallbackReason: fallback.fallbackReason,
      blockedClaims,
      suppressedFacts: factValidation.suppressedFacts,
      warnings
    };
  }

  private selectPrimaryReason(input: {
    warnings: string[];
    blockedClaims: string[];
    malformedOutput: boolean;
    noTemplatePath: boolean;
    hardBlocker: boolean;
  }): string {
    if (input.noTemplatePath) {
      return "no_template_path";
    }
    if (input.hardBlocker) {
      return input.blockedClaims[0] ?? "hard_compliance_blocker";
    }
    if (input.malformedOutput) {
      return "malformed_output";
    }
    return input.warnings[0] ?? "safeguard_validation_failed";
  }
}

