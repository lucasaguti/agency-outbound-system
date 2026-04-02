import { Injectable } from "@nestjs/common";

@Injectable()
export class CompositionSafeguardService {
  validate(input: { subjectRendered: string; bodyRendered: string }) {
    const warnings: string[] = [];

    if (!input.subjectRendered.trim()) {
      warnings.push("empty_subject");
    }

    if (!input.bodyRendered.trim()) {
      warnings.push("empty_body");
    }

    if (input.bodyRendered.length < 20) {
      warnings.push("body_too_short");
    }

    const reviewRequired = warnings.includes("empty_subject") || warnings.includes("empty_body");

    return {
      guardrailOutcome: reviewRequired ? "BLOCKED" : warnings.length > 0 ? "WARN" : "PASS",
      reviewRequired,
      compositionWarnings: warnings
    };
  }
}

