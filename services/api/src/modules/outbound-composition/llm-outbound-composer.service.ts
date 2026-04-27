import { Injectable } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import type { CompositionContextEnvelope, OutboundComposerOutput, OutboundCompositionMode } from "@repo/contracts";
import { OutboundCompositionLlmError } from "./composition-provider";
import { OpenAiOutboundCompositionProvider } from "./openai-outbound-composition-provider.service";
import { OutboundCompositionOutputContractService } from "./outbound-composition-output-contract.service";
import { OutboundCompositionPromptBuilder } from "./outbound-composition-prompt-builder.service";

@Injectable()
export class LlmOutboundComposer {
  private readonly env = loadAppEnv();

  constructor(
    private readonly provider: OpenAiOutboundCompositionProvider,
    private readonly promptBuilder: OutboundCompositionPromptBuilder,
    private readonly outputContract: OutboundCompositionOutputContractService
  ) {}

  async compose(mode: OutboundCompositionMode, envelope: CompositionContextEnvelope): Promise<OutboundComposerOutput> {
    if (!this.env.LLM_ENABLED || this.env.LLM_MODE === "disabled") {
      throw new OutboundCompositionLlmError(
        "llm_provider_mode_disabled",
        "provider_mode_disabled",
        false,
        "llm_outbound_composer_disabled"
      );
    }

    const prompt = this.promptBuilder.build({ mode, envelope });
    const generated = await this.provider.invoke({
      mode,
      envelope,
      prompt
    });

    const validated = this.outputContract.validate({
      subject: generated.subject,
      body: generated.body,
      rationale: generated.rationale,
      citationsUsed: generated.citationsUsed,
      personalizationFieldsUsed: generated.personalizationFieldsUsed
    });

    const output = {
      subjectRendered: validated.subject,
      bodyRendered: validated.body,
      personalizationSummary:
        mode === "LLM_HIGH_PERSONALIZATION"
          ? "high_personalization_generated"
          : "bounded_personalization_generated",
      factsUsed: validated.personalizationFieldsUsed,
      warnings:
        generated.providerMode === "mock"
          ? ["llm_mock_mode"]
          : [],
      confidence: mode === "LLM_HIGH_PERSONALIZATION" ? 0.84 : 0.79,
      rationale: validated.rationale,
      citationsUsed: validated.citationsUsed,
      personalizationFieldsUsed: validated.personalizationFieldsUsed,
      providerMetadata: {
        provider: generated.provider,
        mode: generated.providerMode,
        model: generated.model,
        effectiveModel: generated.effectiveModel ?? generated.model,
        lane: generated.lane ?? "COMPOSITION",
        domain: generated.domain ?? "outbound_composition",
        requestId: generated.requestId,
        responseId: generated.responseId,
        promptVersion: prompt.promptVersion,
        latencyMs: generated.latencyMs,
        tokenUsagePrompt: generated.tokenUsagePrompt,
        tokenUsageCompletion: generated.tokenUsageCompletion,
        totalTokens: generated.totalTokens,
        validationStatus: "valid",
        retryCount: generated.retryCount
      }
    };

    return output as OutboundComposerOutput;
  }
}

