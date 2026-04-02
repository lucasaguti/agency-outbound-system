import { Injectable } from "@nestjs/common";
import type { CompositionContextEnvelope, OutboundComposerOutput } from "@repo/contracts";

@Injectable()
export class FactUsageGuardService {
  evaluate(envelope: CompositionContextEnvelope, output: OutboundComposerOutput): {
    valid: boolean;
    blockedClaims: string[];
    suppressedFacts: string[];
    warnings: string[];
  } {
    const blockedClaims: string[] = [];
    const warnings: string[] = [];

    const allowedFacts = new Set<string>([
      ...this.extractFactKeys(envelope.candidateContext.verifiedFacts),
      ...this.extractFactKeys(envelope.candidateContext.inferredFacts)
    ]);

    const requestedFacts = output.factsUsed ?? [];
    const unsupportedFacts = requestedFacts.filter((fact) => !allowedFacts.has(fact));
    if (unsupportedFacts.length > 0) {
      blockedClaims.push(...unsupportedFacts.map((fact) => `unsupported_fact:${fact}`));
    }

    const inferredSet = new Set<string>(this.extractFactKeys(envelope.candidateContext.inferredFacts));
    for (const fact of requestedFacts) {
      if (inferredSet.has(fact) && !this.hasSofteningLanguage(output.bodyRendered)) {
        warnings.push(`inferred_fact_without_softening:${fact}`);
      }
    }

    const suppressedFacts = envelope.candidateContext.missingFacts.map((fact) => `missing_fact:${fact}`);

    return {
      valid: blockedClaims.length === 0,
      blockedClaims,
      suppressedFacts,
      warnings
    };
  }

  private extractFactKeys(entries: unknown[]): string[] {
    return entries
      .map((entry) => {
        if (typeof entry === "object" && entry !== null) {
          const key = (entry as Record<string, unknown>).key;
          if (typeof key === "string" && key.trim().length > 0) {
            return key;
          }
        }
        return null;
      })
      .filter((value): value is string => Boolean(value));
  }

  private hasSofteningLanguage(text: string): boolean {
    return /\b(may|might|likely|appears|seems|could|potentially)\b/i.test(text);
  }
}

