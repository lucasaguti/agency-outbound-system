import { Injectable } from "@nestjs/common";
import type { CompositionContextEnvelope, OutboundComposerOutput } from "@repo/contracts";

@Injectable()
export class ClaimPolicyGuardService {
  evaluate(envelope: CompositionContextEnvelope, output: OutboundComposerOutput): {
    valid: boolean;
    blockedClaims: string[];
    warnings: string[];
  } {
    const blockedClaims: string[] = [];
    const warnings: string[] = [];

    const text = `${output.subjectRendered}\n${output.bodyRendered}`.toLowerCase();
    const bannedClasses = envelope.safetyContext.bannedClaimClasses.map((entry) => entry.toLowerCase());

    const patterns: Array<{ claimClass: string; regex: RegExp }> = [
      { claimClass: "fabricated_relationship", regex: /\b(as discussed|as promised|per our prior call)\b/i },
      { claimClass: "invented_initiatives", regex: /\b(your initiative|your transformation program|current rollout)\b/i },
      { claimClass: "unverifiable_performance_claim", regex: /\b(increase(d)? by \d+%|guaranteed results?)\b/i },
      { claimClass: "false_urgency", regex: /\b(last chance|expires today|act now or lose)\b/i },
      { claimClass: "fabricated_familiarity", regex: /\b(great reconnecting|as always)\b/i },
      { claimClass: "invented_metrics_or_timelines", regex: /\b(in \d+ days we will|within \d+ days guaranteed)\b/i }
    ];

    for (const pattern of patterns) {
      if (pattern.regex.test(text) && bannedClasses.includes(pattern.claimClass)) {
        blockedClaims.push(`banned_claim_class:${pattern.claimClass}`);
      }
    }

    if (/\b\d{2,}%\b/.test(text) && !text.includes("source") && !text.includes("evidence")) {
      warnings.push("metric_claim_without_source");
    }

    return {
      valid: blockedClaims.length === 0,
      blockedClaims,
      warnings
    };
  }
}

