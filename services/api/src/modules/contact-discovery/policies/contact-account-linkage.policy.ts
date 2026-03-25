import { Injectable } from "@nestjs/common";

@Injectable()
export class ContactAccountLinkagePolicy {
  evaluate(input: { email?: string | null; accountDomain?: string | null; sourceConfidence?: number | null }) {
    const normalizedEmail = input.email?.trim().toLowerCase();
    const normalizedDomain = input.accountDomain?.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");

    if (!normalizedEmail) {
      return {
        confidence: 0,
        accepted: false,
        reason: "missing_email"
      };
    }

    const emailDomain = normalizedEmail.split("@")[1] ?? "";
    const domainMatches = Boolean(normalizedDomain && emailDomain === normalizedDomain);
    const sourceConfidence = typeof input.sourceConfidence === "number" ? input.sourceConfidence : 0.5;
    const confidence = Number(
      Math.max(0, Math.min(1, (domainMatches ? 0.75 : 0.35) + sourceConfidence * 0.25)).toFixed(4)
    );

    return {
      confidence,
      accepted: confidence >= 0.7,
      reason: confidence >= 0.7 ? undefined : domainMatches ? "low_linkage_confidence" : "domain_mismatch"
    };
  }
}

