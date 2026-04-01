import { Injectable } from "@nestjs/common";
import { prisma, type Prisma } from "@repo/db";

interface CandidateRef {
  candidateType: "ACCOUNT_HYPOTHESIS" | "CONTACT_HYPOTHESIS";
  candidateId: string;
}

@Injectable()
export class CandidateSendabilityGateService {
  async evaluateCandidate(input: CandidateRef) {
    const now = new Date();

    if (input.candidateType === "ACCOUNT_HYPOTHESIS") {
      const row = await prisma.accountHypothesis.findUnique({ where: { id: input.candidateId } });
      if (!row) return null;

      const geo = (await prisma.geographyAssessment.findFirst({
        where: { accountHypothesisId: row.id } as any,
        orderBy: [{ createdAt: "desc" }]
      })) as any;

      const blockers = this.computeBlockers({
        hasCanonicalLink: Boolean(row.canonicalAccountId),
        hasProvenance: true,
        dedupePassed: row.accountMergeStatus === "MATCHED" || row.accountMergeStatus === "NOT_EVALUATED",
        geographyStatus: geo?.status,
        reviewRequiredReason: row.reviewRequiredReason ?? undefined
      });

      const approved = blockers.length === 0;
      const decision = {
        candidateType: input.candidateType,
        candidateId: row.id,
        approved,
        blockers,
        geography: geo
          ? {
              status: geo.status,
              mode: geo.verificationMode,
              score: geo.score,
              thresholdUsed: geo.thresholdUsed,
              reasonSummary: geo.reasonSummary
            }
          : null,
        evaluatedAt: now.toISOString()
      };

      await prisma.accountHypothesis.update({
        where: { id: row.id },
        data: {
          status: approved ? "SENDABLE_APPROVED" : row.status,
          sendabilityEvaluatedAt: now,
          sendabilityBlockers: blockers,
          sendabilityDecision: decision as Prisma.InputJsonValue
        } as any
      });

      return decision;
    }

    const row = await prisma.contactHypothesis.findUnique({ where: { id: input.candidateId } });
    if (!row) return null;

    const geo = (await prisma.geographyAssessment.findFirst({
      where: { contactHypothesisId: row.id } as any,
      orderBy: [{ createdAt: "desc" }]
    })) as any;

    const blockers = this.computeBlockers({
      hasCanonicalLink: Boolean(row.canonicalContactId),
      hasProvenance: true,
      dedupePassed: row.contactMergeStatus === "MATCHED" || row.contactMergeStatus === "NOT_EVALUATED",
      geographyStatus: geo?.status,
      reviewRequiredReason: row.reviewRequiredReason ?? undefined
    });

    const approved = blockers.length === 0;
    const decision = {
      candidateType: input.candidateType,
      candidateId: row.id,
      approved,
      blockers,
      geography: geo
        ? {
            status: geo.status,
            mode: geo.verificationMode,
            score: geo.score,
            thresholdUsed: geo.thresholdUsed,
            reasonSummary: geo.reasonSummary
          }
        : null,
      evaluatedAt: now.toISOString()
    };

    await prisma.contactHypothesis.update({
      where: { id: row.id },
      data: {
        status: approved ? "SENDABLE_APPROVED" : row.status,
        sendabilityEvaluatedAt: now,
        sendabilityBlockers: blockers,
        sendabilityDecision: decision as Prisma.InputJsonValue,
        handoffStatus: approved ? "ELIGIBLE" : "BLOCKED",
        handoffEligibleAt: approved ? now : null,
        handoffBlockedReason: approved ? null : blockers.join(",")
      } as any
    });

    return decision;
  }

  async listSendableQueue(input?: { clientId?: string; campaignId?: string; limit?: number }) {
    const limit = Math.max(1, Math.min(input?.limit ?? 100, 200));
    return prisma.contactHypothesis.findMany({
      where: {
        status: "SENDABLE_APPROVED",
        ...(input?.clientId ? { clientId: input.clientId } : {}),
        ...(input?.campaignId ? { campaignId: input.campaignId } : {})
      },
      orderBy: [{ createdAt: "desc" }] as any,
      take: limit
    });
  }

  private computeBlockers(input: {
    hasCanonicalLink: boolean;
    hasProvenance: boolean;
    dedupePassed: boolean;
    geographyStatus?: string;
    reviewRequiredReason?: string;
  }) {
    const blockers: string[] = [];
    if (!input.hasCanonicalLink) blockers.push("missing_canonical_link");
    if (!input.hasProvenance) blockers.push("missing_provenance");
    if (!input.dedupePassed) blockers.push("dedupe_not_resolved");
    if (!input.geographyStatus) blockers.push("geography_not_assessed");
    if (input.geographyStatus === "GEO_REVIEW_REQUIRED") blockers.push("geography_review_required");
    if (input.geographyStatus === "GEO_FAILED") blockers.push("geography_failed");
    if (input.reviewRequiredReason) blockers.push(`review_required:${input.reviewRequiredReason}`);
    return blockers;
  }
}

