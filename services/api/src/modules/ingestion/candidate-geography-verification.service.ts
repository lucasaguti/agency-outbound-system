import { Injectable } from "@nestjs/common";
import { prisma } from "@repo/db";

interface EvaluateGeoInput {
  runId: string;
  clientId: string;
  campaignId?: string;
}

@Injectable()
export class CandidateGeographyVerificationService {
  private readonly strictDefaultThreshold = 0.85;

  async evaluateForRun(input: EvaluateGeoInput) {
    const campaign = input.campaignId
      ? await prisma.campaign.findUnique({ where: { id: input.campaignId } })
      : null;
    const threshold =
      Number((campaign as unknown as Record<string, unknown> | null)?.geographyVerificationThreshold) || this.strictDefaultThreshold;

    const accountHypotheses = await prisma.accountHypothesis.findMany({ where: { researchRunId: input.runId } });
    const contactHypotheses = await prisma.contactHypothesis.findMany({ where: { researchRunId: input.runId } });

    let created = 0;
    for (const account of accountHypotheses) {
      const geo = this.normalize(account.geography);
      const hasDeterministic = geo.length > 0 && geo !== "unknown";
      const llmScore = hasDeterministic ? null : this.deriveMockLlmScore(`${account.accountName}:${account.websiteOrDomain ?? ""}`);

      const status = hasDeterministic
        ? "GEO_VERIFIED_DETERMINISTIC"
        : (llmScore ?? 0) >= threshold
          ? "GEO_VERIFIED_LLM"
          : (llmScore ?? 0) < 0.45
            ? "GEO_FAILED"
            : "GEO_REVIEW_REQUIRED";

      await prisma.geographyAssessment.create({
        data: {
          researchRunId: input.runId,
          clientId: input.clientId,
          campaignId: input.campaignId,
          accountHypothesisId: account.id,
          targetType: "ACCOUNT_HYPOTHESIS",
          targetRef: account.id,
          targetGeographyType: "STATE",
          targetGeographyValue: { raw: account.geography ?? null },
          geographyInput: account.geography ?? undefined,
          status: status as any,
          verificationMode: hasDeterministic ? "DETERMINISTIC" : "LLM",
          score: llmScore ?? undefined,
          thresholdUsed: hasDeterministic ? undefined : threshold,
          reasonSummary: hasDeterministic
            ? "deterministic_geography_signal_available"
            : (llmScore ?? 0) >= threshold
              ? "llm_geography_score_pass"
              : "llm_geography_score_below_threshold",
          evidenceIds: [],
          conflictingSignals: hasDeterministic ? [] : ["insufficient_deterministic_geo_evidence"],
          rationale: hasDeterministic ? "deterministic_geography_match" : "llm_geography_verification_required"
        } as any
      });
      created += 1;

      if (status === "GEO_REVIEW_REQUIRED" || status === "GEO_FAILED") {
        await prisma.accountHypothesis.update({
          where: { id: account.id },
          data: {
            status: "REVIEW_REQUIRED",
            reviewRequiredReason: status === "GEO_FAILED" ? "geography_failed" : "geography_review_required"
          }
        });
      }
    }

    for (const contact of contactHypotheses) {
      const location = this.normalize(contact.location);
      const hasDeterministic = location.length > 0 && location !== "unknown";
      const llmScore = hasDeterministic ? null : this.deriveMockLlmScore(`${contact.firstName}:${contact.lastName ?? ""}:${contact.email ?? ""}`);

      const status = hasDeterministic
        ? "GEO_VERIFIED_DETERMINISTIC"
        : (llmScore ?? 0) >= threshold
          ? "GEO_VERIFIED_LLM"
          : (llmScore ?? 0) < 0.45
            ? "GEO_FAILED"
            : "GEO_REVIEW_REQUIRED";

      await prisma.geographyAssessment.create({
        data: {
          researchRunId: input.runId,
          clientId: input.clientId,
          campaignId: input.campaignId,
          contactHypothesisId: contact.id,
          targetType: "CONTACT_HYPOTHESIS",
          targetRef: contact.id,
          targetGeographyType: "STATE",
          targetGeographyValue: { raw: contact.location ?? null },
          geographyInput: contact.location ?? undefined,
          status: status as any,
          verificationMode: hasDeterministic ? "DETERMINISTIC" : "LLM",
          score: llmScore ?? undefined,
          thresholdUsed: hasDeterministic ? undefined : threshold,
          reasonSummary: hasDeterministic
            ? "deterministic_geography_signal_available"
            : (llmScore ?? 0) >= threshold
              ? "llm_geography_score_pass"
              : "llm_geography_score_below_threshold",
          evidenceIds: [],
          conflictingSignals: hasDeterministic ? [] : ["insufficient_deterministic_geo_evidence"],
          rationale: hasDeterministic ? "deterministic_geography_match" : "llm_geography_verification_required"
        } as any
      });
      created += 1;

      if (status === "GEO_REVIEW_REQUIRED" || status === "GEO_FAILED") {
        await prisma.contactHypothesis.update({
          where: { id: contact.id },
          data: {
            status: "REVIEW_REQUIRED",
            reviewRequiredReason: status === "GEO_FAILED" ? "geography_failed" : "geography_review_required"
          }
        });
      }
    }

    return { threshold, createdAssessments: created };
  }

  private deriveMockLlmScore(seed: string): number {
    let sum = 0;
    for (let i = 0; i < seed.length; i += 1) {
      sum += seed.charCodeAt(i) * (i + 17);
    }
    const normalized = (sum % 1000) / 1000;
    return Number((0.35 + normalized * 0.6).toFixed(3));
  }

  private normalize(value: string | null | undefined) {
    return (value ?? "").trim().toLowerCase();
  }
}

