import { Injectable } from "@nestjs/common";

@Injectable()
export class LlmAssistGuardrailPolicy {
  evaluate(input: {
    fitScore: number;
    recommendationFlags: string[];
    sourceProvenancePresent: boolean;
  }) {
    if (!input.sourceProvenancePresent) {
      return {
        status: "REVIEW_REQUIRED" as const,
        reason: "missing_source_provenance"
      };
    }

    if (input.fitScore < 0.55 || input.recommendationFlags.includes("fit_uncertain")) {
      return {
        status: "REVIEW_REQUIRED" as const,
        reason: "llm_fit_uncertain"
      };
    }

    return {
      status: "COMPLETED" as const,
      reason: undefined
    };
  }
}

