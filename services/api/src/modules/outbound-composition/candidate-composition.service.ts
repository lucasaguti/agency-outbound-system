import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import type {
  CompositionContextEnvelope,
  OutboundComposerOutput,
  OutboundCompositionMode
} from "@repo/contracts";
import { EventSource, Prisma, prisma } from "@repo/db";
import { OutboundCompositionLlmError } from "./composition-provider";
import { CompositionArtifactService } from "./composition-artifact.service";
import { OutboundCompositionApprovalPolicyService } from "./outbound-composition-approval-policy.service";
import { buildPromptSnapshotHash } from "./pre-execution-prompt-snapshot";
import { CompositionSafeguardService } from "./composition-safeguard.service";
import { DeterministicTemplateComposer } from "./deterministic-template-composer.service";
import { LlmOutboundComposer } from "./llm-outbound-composer.service";
import { OutboundCompositionPromptBuilder } from "./outbound-composition-prompt-builder.service";

@Injectable()
export class CandidateCompositionService {
  private readonly env = loadAppEnv();

  private asEnhancedOutput(output: OutboundComposerOutput): OutboundComposerOutput & {
    rationale?: string | null;
    citationsUsed?: string[];
    personalizationFieldsUsed?: string[];
    providerMetadata?: {
      provider?: string;
      mode?: string;
      model?: string;
      effectiveModel?: string;
      lane?: string;
      domain?: string;
      requestId?: string;
      responseId?: string;
      promptVersion?: string;
      latencyMs?: number;
      tokenUsagePrompt?: number;
      tokenUsageCompletion?: number;
      totalTokens?: number;
      validationStatus?: string;
      failureClass?: string | null;
      retryCount?: number;
    };
  } {
    return output as OutboundComposerOutput & {
      rationale?: string | null;
      citationsUsed?: string[];
      personalizationFieldsUsed?: string[];
      providerMetadata?: {
        provider?: string;
        mode?: string;
        model?: string;
        effectiveModel?: string;
        lane?: string;
        domain?: string;
        requestId?: string;
        responseId?: string;
        promptVersion?: string;
        latencyMs?: number;
        tokenUsagePrompt?: number;
        tokenUsageCompletion?: number;
        totalTokens?: number;
        validationStatus?: string;
        failureClass?: string | null;
        retryCount?: number;
      };
    };
  }

  constructor(
    private readonly artifactService: CompositionArtifactService,
    private readonly approvalPolicyService: OutboundCompositionApprovalPolicyService,
    private readonly deterministicComposer: DeterministicTemplateComposer,
    private readonly llmComposer: LlmOutboundComposer,
    private readonly safeguardService: CompositionSafeguardService,
    private readonly promptBuilder: OutboundCompositionPromptBuilder
  ) {}

  async composeForEnrollmentStep(input: {
    sequenceEnrollmentId: string;
    campaignId: string;
    stepNumber: number;
    envelope: CompositionContextEnvelope;
    forceRerun?: boolean;
  }) {
    const selectedMode = this.chooseCompositionMode(input.envelope);
    const factsHash = this.computeFactsHash(input.envelope);
    const promptBundle = this.promptBuilder.build({ mode: selectedMode, envelope: input.envelope });
    const promptSnapshot = buildPromptSnapshotHash({
      mode: selectedMode,
      envelope: input.envelope,
      promptBundle
    });
    const preExecution = await this.approvalPolicyService.evaluate({
      campaignId: input.campaignId,
      mode: selectedMode,
      envelope: input.envelope,
      promptSnapshotHash: promptSnapshot.promptSnapshotHash,
      promptVersion: promptBundle.promptVersion,
      schemaVersion: input.envelope.systemContext.schemaVersion
    });

    await this.writeCompositionEvent(input.sequenceEnrollmentId, "run_created", {
      stepNumber: input.stepNumber,
      selectedMode,
      factsHash,
      approvalRequired: preExecution.approvalRequired,
      riskTriggerFlags: preExecution.riskTriggerFlags,
      decisionSource: preExecution.decisionSource,
      decisionComputedAt: preExecution.computedAt,
      decisionDetails: preExecution.details,
      promptSnapshotHash: promptSnapshot.promptSnapshotHash
    });
    await this.writeCompositionEvent(input.sequenceEnrollmentId, "context_resolved", {
      stepNumber: input.stepNumber,
      templateId: input.envelope.stepContext.selectedTemplateId,
      resolutionSource: input.envelope.stepContext.resolutionSource
    });

    const reusable = await this.loadOrCreateCompositionRun({
      sequenceEnrollmentId: input.sequenceEnrollmentId,
      stepNumber: input.stepNumber,
      factsHash,
      forceRerun: input.forceRerun
    });

    if (reusable) {
      return {
        run: reusable.run,
        artifact: reusable.artifact,
        reused: true,
        mode: reusable.run.compositionMode,
        factsHash
      };
    }

    let mode = selectedMode;
    let generated: OutboundComposerOutput;
    let safeguard: ReturnType<CompositionSafeguardService["validate"]> | null = null;

    try {
      generated = await this.generateByMode(mode, input.envelope);
      const enhanced = this.asEnhancedOutput(generated);
      await this.writeCompositionEvent(input.sequenceEnrollmentId, "render_succeeded", {
        stepNumber: input.stepNumber,
        mode,
        provider: enhanced.providerMetadata?.provider,
        providerMode: enhanced.providerMetadata?.mode,
        model: enhanced.providerMetadata?.model,
        promptVersion: enhanced.providerMetadata?.promptVersion,
        latencyMs: enhanced.providerMetadata?.latencyMs,
        retryCount: enhanced.providerMetadata?.retryCount
      });
    } catch (error) {
      const failureClass = error instanceof OutboundCompositionLlmError ? error.failureClass : "provider_invocation_failed";
      const fallbackReasonCode = this.toFallbackReasonCode(error);

      await this.writeCompositionEvent(input.sequenceEnrollmentId, "render_failed", {
        stepNumber: input.stepNumber,
        mode,
        failureClass,
        fallbackReason: fallbackReasonCode,
        retryEligible: error instanceof OutboundCompositionLlmError ? error.retryable : false,
        details: error instanceof OutboundCompositionLlmError ? error.details : undefined
      });

      if (!this.shouldFallback(mode, input.envelope)) {
        throw new Error("llm_outbound_composition_failed_without_fallback");
      }

      mode = "DETERMINISTIC_TEMPLATE";
      generated = await this.generateByMode(mode, input.envelope);
      await this.writeCompositionEvent(input.sequenceEnrollmentId, "render_fallback", {
        stepNumber: input.stepNumber,
        reason: fallbackReasonCode
      });
    }

    safeguard = this.safeguardService.validate({
      envelope: input.envelope,
      output: generated,
      sourceMode: mode
    });

    if (safeguard.fallbackAction === "DETERMINISTIC_FALLBACK" && mode !== "DETERMINISTIC_TEMPLATE") {
      mode = "DETERMINISTIC_TEMPLATE";
      generated = await this.generateByMode(mode, input.envelope);

      safeguard = this.safeguardService.validate({
        envelope: input.envelope,
        output: generated,
        sourceMode: mode
      });

      await this.writeCompositionEvent(input.sequenceEnrollmentId, "render_fallback", {
        stepNumber: input.stepNumber,
        reason: safeguard.fallbackReason ?? "safeguard_triggered_deterministic_fallback"
      });
    }

    if (safeguard.fallbackAction === "HARD_FAIL") {
      await this.writeCompositionEvent(input.sequenceEnrollmentId, "validation_failed", {
        stepNumber: input.stepNumber,
        reason: safeguard.fallbackReason ?? "hard_fail"
      });
      throw new Error(`outbound_composition_hard_fail:${safeguard.fallbackReason ?? "unknown"}`);
    }

    const persisted = await this.persistRenderedArtifact({
      campaignId: input.campaignId,
      sequenceEnrollmentId: input.sequenceEnrollmentId,
      stepNumber: input.stepNumber,
      envelope: input.envelope,
      mode,
      output: generated,
      safeguard,
      factsHash,
      fallbackReason: safeguard.fallbackReason,
      promptSnapshotHash: promptSnapshot.promptSnapshotHash,
      approvalRequired: preExecution.approvalRequired,
      riskTriggerFlags: preExecution.riskTriggerFlags
    });

    if (safeguard.reviewRequired) {
      await this.writeCompositionEvent(input.sequenceEnrollmentId, "review_required", {
        stepNumber: input.stepNumber,
        reviewReason: safeguard.reviewReason,
        blockedClaims: safeguard.blockedClaims
      });
    }

    if (!safeguard.valid) {
      await this.writeCompositionEvent(input.sequenceEnrollmentId, "validation_failed", {
        stepNumber: input.stepNumber,
        warnings: safeguard.warnings,
        blockedClaims: safeguard.blockedClaims
      });
    }

    if (safeguard.blockedClaims.length > 0) {
      await this.writeCompositionEvent(input.sequenceEnrollmentId, "claim_blocked", {
        stepNumber: input.stepNumber,
        blockedClaims: safeguard.blockedClaims
      });
    }

    return {
      ...persisted,
      mode,
      factsHash
    };
  }

  async loadOrCreateCompositionRun(input: {
    sequenceEnrollmentId: string;
    stepNumber: number;
    factsHash: string;
    forceRerun?: boolean;
  }) {
    if (input.forceRerun) {
      return null;
    }

    return this.artifactService.findReusableArtifactByFingerprint({
      sequenceEnrollmentId: input.sequenceEnrollmentId,
      stepNumber: input.stepNumber,
      factsHash: input.factsHash
    });
  }

  chooseCompositionMode(envelope: CompositionContextEnvelope): OutboundCompositionMode {
    if (!this.env.LLM_ENABLED || this.env.LLM_MODE === "disabled") {
      return "DETERMINISTIC_TEMPLATE";
    }

    if (envelope.candidateContext.personalizationRichness === "R0_MINIMAL") {
      return "DETERMINISTIC_TEMPLATE";
    }

    if (envelope.systemContext.compositionMode === "LLM_HIGH_PERSONALIZATION") {
      if (envelope.candidateContext.personalizationRichness === "R3_PREMIUM") {
        return "LLM_HIGH_PERSONALIZATION";
      }
      return "LLM_BOUNDED_PERSONALIZATION";
    }

    if (envelope.systemContext.compositionMode === "LLM_BOUNDED_PERSONALIZATION") {
      return "LLM_BOUNDED_PERSONALIZATION";
    }

    return "DETERMINISTIC_TEMPLATE";
  }

  async persistRenderedArtifact(input: {
    campaignId: string;
    sequenceEnrollmentId: string;
    stepNumber: number;
    envelope: CompositionContextEnvelope;
    mode: OutboundCompositionMode;
    output: OutboundComposerOutput;
    safeguard: ReturnType<CompositionSafeguardService["validate"]>;
    factsHash: string;
    fallbackReason: string | null;
    promptSnapshotHash: string;
    approvalRequired: boolean;
    riskTriggerFlags: string[];
  }) {
    const enhanced = this.asEnhancedOutput(input.output);
    return this.artifactService.ensureArtifactForStep({
      campaignId: input.campaignId,
      sequenceEnrollmentId: input.sequenceEnrollmentId,
      contactId: input.envelope.candidateContext.contactId,
      accountId: input.envelope.candidateContext.accountId,
      stepNumber: input.stepNumber,
      mode: input.mode,
      templateId: input.envelope.stepContext.selectedTemplateId,
      sequencePresetId: input.envelope.stepContext.sequencePresetId,
      offerProfileId: input.envelope.campaignContext.offerProfileId,
      clientProfileId: input.envelope.campaignContext.clientProfileId,
      fallbackReason: input.fallbackReason,
      promptVersion: enhanced.providerMetadata?.promptVersion ?? input.envelope.systemContext.promptVersion,
      schemaVersion: input.envelope.systemContext.schemaVersion,
      providerName: enhanced.providerMetadata?.provider ?? (input.mode === "DETERMINISTIC_TEMPLATE" ? "deterministic" : "openai"),
      providerModel:
        enhanced.providerMetadata?.effectiveModel ??
        enhanced.providerMetadata?.model ??
        (input.mode === "DETERMINISTIC_TEMPLATE"
          ? "template"
          : (this.env as typeof this.env & { LLM_COMPOSITION_PRIMARY_MODEL?: string }).LLM_COMPOSITION_PRIMARY_MODEL ?? this.env.LLM_OPENAI_MODEL),
      subjectRendered: input.output.subjectRendered,
      bodyRendered: input.output.bodyRendered,
      plainTextRendered: input.output.bodyRendered,
      personalizationRichness: input.envelope.candidateContext.personalizationRichness,
      guardrailOutcome: input.safeguard.guardrailOutcome,
      reviewRequired: input.safeguard.reviewRequired,
      reviewReason: input.safeguard.reviewReason,
      blockedClaims: input.safeguard.blockedClaims,
      suppressedFacts: input.safeguard.suppressedFacts,
      compositionWarnings: [...input.output.warnings, ...input.safeguard.warnings],
      tokenUsagePrompt: enhanced.providerMetadata?.tokenUsagePrompt,
      tokenUsageCompletion: enhanced.providerMetadata?.tokenUsageCompletion,
      latencyMs: enhanced.providerMetadata?.latencyMs,
      factUsageSummary: {
        factsUsed: input.output.factsUsed,
        citationsUsed: enhanced.citationsUsed ?? [],
        personalizationFieldsUsed: enhanced.personalizationFieldsUsed ?? [],
        rationale: enhanced.rationale ?? null,
        blockedClaims: input.safeguard.blockedClaims,
        suppressedFacts: input.safeguard.suppressedFacts,
        personalizationSummary: input.output.personalizationSummary,
        confidence: input.output.confidence,
        resolutionSource: input.envelope.stepContext.resolutionSource,
        lane: enhanced.providerMetadata?.lane ?? "COMPOSITION",
        domain: enhanced.providerMetadata?.domain ?? "outbound_composition",
        effectiveModel:
          enhanced.providerMetadata?.effectiveModel ??
          enhanced.providerMetadata?.model ??
          (input.mode === "DETERMINISTIC_TEMPLATE"
            ? "template"
            : (this.env as typeof this.env & { LLM_COMPOSITION_PRIMARY_MODEL?: string }).LLM_COMPOSITION_PRIMARY_MODEL ?? this.env.LLM_OPENAI_MODEL),
        deterministicFallbackUsed:
          input.mode === "DETERMINISTIC_TEMPLATE" &&
          ((input.fallbackReason ?? "").trim().length > 0 ||
            input.envelope.systemContext.compositionMode !== "DETERMINISTIC_TEMPLATE"),
        failureReasonIfLiveFailed:
          input.mode === "DETERMINISTIC_TEMPLATE" && input.fallbackReason ? input.fallbackReason : null,
        providerMetadata: enhanced.providerMetadata ?? null
      },
      factsHash: input.factsHash,
      promptSnapshotHash: input.promptSnapshotHash,
      approvalRequired: input.approvalRequired,
      riskTriggerFlags: input.riskTriggerFlags,
      preExecutionStatus: "EXECUTED"
    });
  }

  private toFallbackReasonCode(error: unknown): string {
    if (!(error instanceof OutboundCompositionLlmError)) {
      return "provider_invocation_failed";
    }

    if (error.reasonCode === "llm_provider_not_configured") {
      return "provider_not_configured";
    }
    if (error.reasonCode === "llm_provider_mode_disabled") {
      return "provider_mode_disabled";
    }
    if (error.reasonCode === "llm_output_validation_failed") {
      return "llm_structured_output_validation_failed";
    }
    return "provider_invocation_failed";
  }

  private async generateByMode(mode: OutboundCompositionMode, envelope: CompositionContextEnvelope): Promise<OutboundComposerOutput> {
    if (mode === "DETERMINISTIC_TEMPLATE") {
      return this.deterministicComposer.compose(envelope);
    }

    return this.llmComposer.compose(mode, envelope);
  }

  private shouldFallback(mode: OutboundCompositionMode, envelope: CompositionContextEnvelope): boolean {
    if (mode === "DETERMINISTIC_TEMPLATE") {
      return false;
    }
    return envelope.safetyContext.fallbackAllowed;
  }

  private computeFactsHash(envelope: CompositionContextEnvelope): string {
    const fingerprint = {
      contactId: envelope.candidateContext.contactId,
      accountId: envelope.candidateContext.accountId,
      stepNumber: envelope.systemContext.stepNumber,
      resolutionSource: envelope.stepContext.resolutionSource,
      verifiedFacts: envelope.candidateContext.verifiedFacts,
      inferredFacts: envelope.candidateContext.inferredFacts,
      templateId: envelope.stepContext.selectedTemplateId,
      promptVersion: envelope.systemContext.promptVersion,
      schemaVersion: envelope.systemContext.schemaVersion
    };

    return createHash("sha256").update(JSON.stringify(fingerprint)).digest("hex");
  }

  private async writeCompositionEvent(entityId: string, action: string, payload: Record<string, unknown>) {
    await prisma.eventLedgerEntry.create({
      data: {
        entityType: "outbound_composition",
        entityId,
        eventType: `outbound-composition.${action}`,
        eventSource: EventSource.SYSTEM_RULE,
        normalizedPayload: payload as Prisma.InputJsonValue
      }
    });
  }
}

