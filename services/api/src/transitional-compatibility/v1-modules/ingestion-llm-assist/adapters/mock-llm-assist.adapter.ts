import { Injectable } from "@nestjs/common";
import {
  LlmAssistAdapter,
  type AccountLlmAssistInput,
  type ContactLlmAssistInput,
  type LlmAssistOutput
} from "./llm-assist.adapter";

@Injectable()
export class MockLlmAssistAdapter extends LlmAssistAdapter {
  readonly adapterName = "mock_llm_assist";

  async runAccountAssist(input: AccountLlmAssistInput): Promise<LlmAssistOutput> {
    const fitScore = this.computeDeterministicScore(`${input.accountName}:${input.geography}:${input.accountType}`);
    return {
      modelName: "mock-llm-v1",
      fitScore,
      summary: `${input.accountName} appears to align with ${input.accountType} outreach in ${input.geography}.`,
      personalizationNotes: [
        `Reference ${input.industrySegment ?? "industry"} initiatives in first touch.`,
        "Use concise outcome framing tied to geography-specific constraints."
      ],
      evidenceSummary: {
        candidateId: input.candidateId,
        usedFields: ["accountName", "websiteOrDomain", "geography", "accountType", "industrySegment"],
        boundedContext: true
      },
      recommendationFlags: fitScore >= 0.7 ? ["fit_high"] : ["fit_uncertain"],
      rawOutcome: "SUCCESS",
      providerMetadata: {
        provider: "openai",
        lane: "ASSIST_RESEARCH",
        domain: "assist_research_ingestion",
        mode: "mock",
        modelAlias: "mock-llm-v1",
        modelResolved: "mock-llm-v1",
        promptVersion: "ingestion-llm-assist-v1",
        runtimeContractVersion: "ingestion-llm-assist-v1",
        effectiveModel: "mock-llm-v1"
      }
    };
  }

  async runContactAssist(input: ContactLlmAssistInput): Promise<LlmAssistOutput> {
    const roleBase = input.buyerRoleClassification?.toLowerCase() ?? "unknown";
    const suggestedRoleClassification = roleBase && roleBase !== "unknown" ? roleBase : "influencer";
    const fitScore = this.computeDeterministicScore(
      `${input.firstName}:${input.lastName ?? ""}:${input.location ?? ""}:${suggestedRoleClassification}`
    );

    return {
      modelName: "mock-llm-v1",
      fitScore,
      summary: `${input.firstName}${input.lastName ? ` ${input.lastName}` : ""} appears relevant for role ${suggestedRoleClassification}.`,
      personalizationNotes: [
        `Mention role context: ${suggestedRoleClassification}.`,
        "Include one short pain-point hypothesis grounded in available evidence."
      ],
      suggestedRoleClassification,
      evidenceSummary: {
        candidateId: input.candidateId,
        usedFields: ["firstName", "lastName", "buyerRoleClassification", "location", "sourceProvenance"],
        boundedContext: true,
        noFabricationPolicy: true
      },
      recommendationFlags: fitScore >= 0.7 ? ["fit_high"] : ["fit_uncertain"],
      rawOutcome: "SUCCESS",
      providerMetadata: {
        provider: "openai",
        lane: "ASSIST_RESEARCH",
        domain: "assist_research_ingestion",
        mode: "mock",
        modelAlias: "mock-llm-v1",
        modelResolved: "mock-llm-v1",
        promptVersion: "ingestion-llm-assist-v1",
        runtimeContractVersion: "ingestion-llm-assist-v1",
        effectiveModel: "mock-llm-v1"
      }
    };
  }

  private computeDeterministicScore(seed: string): number {
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    }
    const normalized = (hash % 1000) / 1000;
    return Number((0.35 + normalized * 0.6).toFixed(4));
  }
}

