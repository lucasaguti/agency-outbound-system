import { Injectable } from "@nestjs/common";
import { LlmAssistAdapter, type AccountLlmAssistInput, type ContactLlmAssistInput, type LlmAssistOutput } from "./llm-assist.adapter";

@Injectable()
export class DisabledLlmAssistAdapter extends LlmAssistAdapter {
  readonly adapterName = "disabled_llm_assist";

  async runAccountAssist(_input: AccountLlmAssistInput): Promise<LlmAssistOutput> {
    return {
      modelName: "llm-disabled",
      fitScore: 0,
      summary: "LLM assist is disabled by configuration.",
      personalizationNotes: [],
      evidenceSummary: {
        disabled: true,
        reason: "llm_mode_disabled"
      },
      recommendationFlags: ["fit_uncertain"],
      rawOutcome: "PROVIDER_ERROR",
      providerMetadata: {
        provider: "openai",
        lane: "ASSIST_RESEARCH",
        domain: "assist_research_ingestion",
        mode: "disabled",
        modelAlias: "llm-disabled",
        modelResolved: "llm-disabled",
        promptVersion: "ingestion-llm-assist-v1",
        runtimeContractVersion: "ingestion-llm-assist-v1",
        effectiveModel: "llm-disabled"
      }
    };
  }

  async runContactAssist(_input: ContactLlmAssistInput): Promise<LlmAssistOutput> {
    return {
      modelName: "llm-disabled",
      fitScore: 0,
      summary: "LLM assist is disabled by configuration.",
      personalizationNotes: [],
      suggestedRoleClassification: "unknown",
      evidenceSummary: {
        disabled: true,
        reason: "llm_mode_disabled"
      },
      recommendationFlags: ["fit_uncertain"],
      rawOutcome: "PROVIDER_ERROR",
      providerMetadata: {
        provider: "openai",
        lane: "ASSIST_RESEARCH",
        domain: "assist_research_ingestion",
        mode: "disabled",
        modelAlias: "llm-disabled",
        modelResolved: "llm-disabled",
        promptVersion: "ingestion-llm-assist-v1",
        runtimeContractVersion: "ingestion-llm-assist-v1",
        effectiveModel: "llm-disabled"
      }
    };
  }
}

