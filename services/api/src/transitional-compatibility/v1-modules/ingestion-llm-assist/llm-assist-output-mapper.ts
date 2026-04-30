import { BadRequestException, Injectable } from "@nestjs/common";
import type { LlmAssistOutput } from "./adapters/llm-assist.adapter";

@Injectable()
export class LlmAssistOutputMapper {
  mapAccountFromJson(input: {
    parsed: Record<string, unknown>;
    modelAlias: string;
    modelResolved: string;
    providerMetadata?: Record<string, unknown>;
  }): LlmAssistOutput {
    const parsed = input.parsed;
    const fitScore = this.readNumber(parsed.fitScore, "fitScore");
    const summary = this.readString(parsed.summary, "summary");
    const notes = this.readStringArray(parsed.notes);
    const uncertainty = this.readUncertainty(parsed.uncertainty);
    const evidence = this.readEvidence(parsed.evidence);

    return {
      modelName: input.modelResolved,
      fitScore,
      summary,
      personalizationNotes: notes,
      evidenceSummary: {
        evidence,
        uncertainty
      },
      recommendationFlags: uncertainty.level === "HIGH" ? ["fit_uncertain"] : ["fit_high"],
      rawOutcome: "SUCCESS",
      providerMetadata: {
        provider: "openai",
        modelAlias: input.modelAlias,
        modelResolved: input.modelResolved,
        ...(input.providerMetadata ?? {})
      }
    };
  }

  mapContactFromJson(input: {
    parsed: Record<string, unknown>;
    modelAlias: string;
    modelResolved: string;
    providerMetadata?: Record<string, unknown>;
  }): LlmAssistOutput {
    const parsed = input.parsed;
    const fitScore = this.readNumber(parsed.fitScore, "fitScore");
    const summary = this.readString(parsed.summary, "summary");
    const notes = this.readStringArray(parsed.notes);
    const uncertainty = this.readUncertainty(parsed.uncertainty);
    const evidence = this.readEvidence(parsed.evidence);
    const suggestedRoleClassification = this.readString(parsed.roleClassification, "roleClassification");

    return {
      modelName: input.modelResolved,
      fitScore,
      summary,
      personalizationNotes: notes,
      suggestedRoleClassification,
      evidenceSummary: {
        evidence,
        uncertainty
      },
      recommendationFlags: uncertainty.level === "HIGH" ? ["fit_uncertain"] : ["fit_high"],
      rawOutcome: "SUCCESS",
      providerMetadata: {
        provider: "openai",
        modelAlias: input.modelAlias,
        modelResolved: input.modelResolved,
        ...(input.providerMetadata ?? {})
      }
    };
  }

  private readString(value: unknown, field: string): string {
    if (typeof value !== "string" || value.trim().length === 0) {
      throw new BadRequestException(`invalid_llm_output_${field}`);
    }
    return value;
  }

  private readNumber(value: unknown, field: string): number {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new BadRequestException(`invalid_llm_output_${field}`);
    }
    return value;
  }

  private readStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) {
      throw new BadRequestException("invalid_llm_output_notes");
    }
    return value.filter((item): item is string => typeof item === "string");
  }

  private readUncertainty(value: unknown): { level: "LOW" | "MEDIUM" | "HIGH"; reasons: string[] } {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new BadRequestException("invalid_llm_output_uncertainty");
    }
    const record = value as Record<string, unknown>;
    const level = record.level;
    if (level !== "LOW" && level !== "MEDIUM" && level !== "HIGH") {
      throw new BadRequestException("invalid_llm_output_uncertainty_level");
    }
    const reasons = Array.isArray(record.reasons) ? record.reasons.filter((item): item is string => typeof item === "string") : [];
    return { level, reasons };
  }

  private readEvidence(value: unknown): Array<{ claim: string; sourceType: string; sourceRef: string }> {
    if (!Array.isArray(value)) {
      throw new BadRequestException("invalid_llm_output_evidence");
    }
    return value
      .map((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
          return null;
        }
        const row = item as Record<string, unknown>;
        if (typeof row.claim !== "string" || typeof row.sourceType !== "string" || typeof row.sourceRef !== "string") {
          return null;
        }
        return {
          claim: row.claim,
          sourceType: row.sourceType,
          sourceRef: row.sourceRef
        };
      })
      .filter((item): item is { claim: string; sourceType: string; sourceRef: string } => Boolean(item));
  }
}

