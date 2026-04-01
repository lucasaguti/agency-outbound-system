import { Injectable } from "@nestjs/common";
import type { StructuredResearchOutput } from "./research-runtime-contracts";

@Injectable()
export class ResearchStructuredOutputValidatorService {
  validate(value: unknown): { ok: true; output: StructuredResearchOutput } | { ok: false; reason: string } {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return { ok: false, reason: "output_not_object" };
    }
    const raw = value as Record<string, unknown>;
    const accountHypothesis = this.asObject(raw.accountHypothesis);
    const contactHypotheses = Array.isArray(raw.contactHypotheses) ? raw.contactHypotheses.filter((item) => this.asObject(item)) as Array<Record<string, unknown>> : [];
    const geographyAssessment = this.asObject(raw.geographyAssessment);
    const evidence = Array.isArray(raw.evidence) ? raw.evidence.filter((item) => this.asObject(item)) as Array<Record<string, unknown>> : [];
    const gaps = Array.isArray(raw.gaps) ? raw.gaps.map((item) => String(item)) : [];
    const conflicts = Array.isArray(raw.conflicts) ? raw.conflicts.map((item) => String(item)) : [];
    const reviewRecommendation = raw.reviewRecommendation === "AUTO_CONTINUE" ? "AUTO_CONTINUE" : "REVIEW_REQUIRED";

    if (!accountHypothesis || !geographyAssessment || contactHypotheses.length === 0 || evidence.length === 0) {
      return { ok: false, reason: "structured_output_required_sections_missing" };
    }

    return {
      ok: true,
      output: {
        accountHypothesis,
        contactHypotheses,
        geographyAssessment,
        evidence,
        gaps,
        conflicts,
        reviewRecommendation
      }
    };
  }

  private asObject(value: unknown) {
    if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
    return null;
  }
}

