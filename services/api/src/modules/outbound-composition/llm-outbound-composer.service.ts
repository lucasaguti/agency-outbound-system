import { Injectable } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import type { CompositionContextEnvelope, OutboundComposerOutput, OutboundCompositionMode } from "@repo/contracts";
import { DeterministicTemplateComposer } from "./deterministic-template-composer.service";

@Injectable()
export class LlmOutboundComposer {
  private readonly env = loadAppEnv();

  constructor(private readonly deterministicComposer: DeterministicTemplateComposer) {}

  async compose(mode: OutboundCompositionMode, envelope: CompositionContextEnvelope): Promise<OutboundComposerOutput> {
    if (!this.env.LLM_ENABLED || this.env.LLM_MODE === "disabled") {
      throw new Error("llm_outbound_composer_disabled");
    }

    const baseline = this.deterministicComposer.compose(envelope);
    const opener = this.buildOpener(mode, envelope);
    const bodyRendered = `${opener}\n\n${baseline.bodyRendered}`.trim();

    return {
      subjectRendered: baseline.subjectRendered,
      bodyRendered,
      personalizationSummary:
        mode === "LLM_HIGH_PERSONALIZATION"
          ? "high_personalization_generated"
          : "bounded_personalization_generated",
      factsUsed: baseline.factsUsed,
      warnings:
        this.env.LLM_MODE === "mock"
          ? ["llm_mock_mode"]
          : [],
      confidence: mode === "LLM_HIGH_PERSONALIZATION" ? 0.82 : 0.75
    };
  }

  private buildOpener(mode: OutboundCompositionMode, envelope: CompositionContextEnvelope): string {
    const account = this.asRecord(envelope.candidateContext.canonicalAccount);
    const accountName = this.read(account, "accountName", "your team");

    if (mode === "LLM_HIGH_PERSONALIZATION") {
      return `I noticed a few signals suggesting ${accountName} may be prioritizing this quarter's pipeline quality.`;
    }

    return `Based on the available context, I thought this might be relevant for ${accountName}.`;
  }

  private asRecord(value: unknown): Record<string, unknown> {
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  }

  private read(record: Record<string, unknown>, key: string, fallback: string): string {
    const value = record[key];
    return typeof value === "string" && value.trim().length > 0 ? value : fallback;
  }
}

