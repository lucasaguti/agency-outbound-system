import { Injectable } from "@nestjs/common";
import type { CompositionContextEnvelope, OutboundComposerOutput } from "@repo/contracts";

@Injectable()
export class RenderedArtifactValidator {
  validate(
    output: OutboundComposerOutput,
    envelope?: CompositionContextEnvelope
  ): { valid: boolean; warnings: string[] } {
    const warnings: string[] = [];

    if (!output.subjectRendered || output.subjectRendered.trim().length === 0) {
      warnings.push("missing_subject");
    }
    if (!output.bodyRendered || output.bodyRendered.trim().length === 0) {
      warnings.push("missing_body");
    }

    const maxSubject = envelope?.safetyContext.maxSubjectLength ?? 180;
    const maxBody = envelope?.safetyContext.maxBodyLength ?? 6000;

    if (output.subjectRendered.length > maxSubject) {
      warnings.push("subject_length_exceeded");
    }
    if (output.bodyRendered.length > maxBody) {
      warnings.push("body_length_exceeded");
    }

    if (/\{\{\s*[a-zA-Z0-9_]+\s*\}\}/.test(output.subjectRendered)) {
      warnings.push("unresolved_subject_placeholder");
    }
    if (/\{\{\s*[a-zA-Z0-9_]+\s*\}\}/.test(output.bodyRendered)) {
      warnings.push("unresolved_body_placeholder");
    }

    const campaignContext = (envelope?.campaignContext ?? {}) as Record<string, unknown>;
    const requireCta = campaignContext.requireCallToAction === true;
    if (requireCta && !/(reply|call|meeting|chat|talk|discuss|book|schedule)/i.test(output.bodyRendered)) {
      warnings.push("required_cta_missing");
    }

    return {
      valid: warnings.length === 0,
      warnings
    };
  }
}

