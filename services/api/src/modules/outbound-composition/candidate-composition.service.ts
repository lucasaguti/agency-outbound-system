import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import type { CompositionContextEnvelope, OutboundComposerOutput, OutboundCompositionMode } from "@repo/contracts";
import { CompositionArtifactService } from "./composition-artifact.service";
import { DeterministicTemplateComposer } from "./deterministic-template-composer.service";
import { LlmOutboundComposer } from "./llm-outbound-composer.service";
import { RenderedArtifactValidator } from "./rendered-artifact-validator.service";

@Injectable()
export class CandidateCompositionService {
  private readonly env = loadAppEnv();

  constructor(
    private readonly artifactService: CompositionArtifactService,
    private readonly deterministicComposer: DeterministicTemplateComposer,
    private readonly llmComposer: LlmOutboundComposer,
    private readonly artifactValidator: RenderedArtifactValidator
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
    let fallbackReason: string | null = null;

    try {
      generated = await this.generateByMode(mode, input.envelope);
    } catch {
      if (!this.shouldFallback(mode, input.envelope)) {
        throw new Error("llm_outbound_composition_failed_without_fallback");
      }
      mode = "DETERMINISTIC_TEMPLATE";
      fallbackReason = "llm_generation_failed_fallback_to_deterministic";
      generated = await this.generateByMode(mode, input.envelope);
    }

    let validation = this.artifactValidator.validate(generated, input.envelope);

    if (!validation.valid && this.shouldFallback(mode, input.envelope) && mode !== "DETERMINISTIC_TEMPLATE") {
      mode = "DETERMINISTIC_TEMPLATE";
      fallbackReason = "llm_validation_failed_fallback_to_deterministic";
      generated = await this.generateByMode(mode, input.envelope);
      validation = this.artifactValidator.validate(generated, input.envelope);
    }

    const persisted = await this.persistRenderedArtifact({
      campaignId: input.campaignId,
      sequenceEnrollmentId: input.sequenceEnrollmentId,
      stepNumber: input.stepNumber,
      envelope: input.envelope,
      mode,
      output: generated,
      validation,
      factsHash,
      fallbackReason
    });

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
    validation: ReturnType<RenderedArtifactValidator["validate"]>;
    factsHash: string;
    fallbackReason: string | null;
  }) {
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
      promptVersion: input.envelope.systemContext.promptVersion,
      schemaVersion: input.envelope.systemContext.schemaVersion,
      providerName: input.mode === "DETERMINISTIC_TEMPLATE" ? "deterministic" : "openai",
      providerModel: input.mode === "DETERMINISTIC_TEMPLATE" ? "template" : this.env.LLM_OPENAI_MODEL,
      subjectRendered: input.output.subjectRendered,
      bodyRendered: input.output.bodyRendered,
      plainTextRendered: input.output.bodyRendered,
      personalizationRichness: input.envelope.candidateContext.personalizationRichness,
      guardrailOutcome: input.validation.valid ? "PASS" : "BLOCKED",
      reviewRequired: !input.validation.valid,
      compositionWarnings: [...input.output.warnings, ...input.validation.warnings],
      factUsageSummary: {
        factsUsed: input.output.factsUsed,
        personalizationSummary: input.output.personalizationSummary,
        confidence: input.output.confidence,
        resolutionSource: input.envelope.stepContext.resolutionSource
      },
      factsHash: input.factsHash
    });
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
}

