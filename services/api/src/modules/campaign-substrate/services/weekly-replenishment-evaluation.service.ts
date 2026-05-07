import { Injectable } from "@nestjs/common";
import {
  CandidatePoolStatus,
  ReplenishmentEligibilityStatus,
  ReplenishmentSkipReason
} from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import {
  computeDeficit,
  computePoolSufficiencyStatus,
  evaluateReplenishmentEligibility
} from "../readiness/replenishment-rules";

export function shouldCreateWeeklyEvaluation(existingEvaluationCount: number): boolean {
  return existingEvaluationCount <= 0;
}

@Injectable()
export class WeeklyReplenishmentEvaluationService {
  private asNumber(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
  }

  constructor(private readonly prisma: PrismaService) {}

  async createOrGetWeeklyEvaluation(input: {
    campaignId: string;
    campaignReplenishmentProfileId: string;
    weekStartAt: Date;
    weekEndAt: Date;
    evaluationAt?: Date;
  }) {
    const existing = await this.prisma.client.weeklyReplenishmentEvaluation.findUnique({
      where: {
        campaignId_campaignReplenishmentProfileId_weekStartAt: {
          campaignId: input.campaignId,
          campaignReplenishmentProfileId: input.campaignReplenishmentProfileId,
          weekStartAt: input.weekStartAt
        }
      }
    });
    if (existing && !shouldCreateWeeklyEvaluation(1)) return existing;

    const [campaign, profile, readyCandidateCount] = await Promise.all([
      this.prisma.client.campaign.findUnique({ where: { id: input.campaignId } }),
      this.prisma.client.campaignReplenishmentProfile.findUnique({ where: { id: input.campaignReplenishmentProfileId } }),
      this.prisma.client.outboundCandidate.count({
        where: {
          campaignId: input.campaignId,
          status: CandidatePoolStatus.READY
        }
      })
    ]);

    if (!campaign || !profile) {
      throw new Error("campaign_or_profile_not_found");
    }

    const weeklyRequiredCandidates = this.asNumber(profile.weeklyRequiredCandidates);
    const targetPoolSize = this.asNumber(profile.targetPoolSize);
    if (weeklyRequiredCandidates === undefined || targetPoolSize === undefined) {
      throw new Error("campaign_replenishment_profile_numeric_fields_invalid");
    }

    const eligibility = this.evaluateEligibilityForCampaign({
      campaign: {
        status: campaign["status"],
        laneMode: campaign["laneMode"],
        pausedAt: campaign["pausedAt"]
      },
      profile: {
        isEnabled: profile["isEnabled"]
      }
    });
    const deficitCount = computeDeficit(targetPoolSize, readyCandidateCount);

    const evaluation = await this.prisma.client.weeklyReplenishmentEvaluation.create({
      data: {
        campaignId: input.campaignId,
        campaignReplenishmentProfileId: input.campaignReplenishmentProfileId,
        weekStartAt: input.weekStartAt,
        weekEndAt: input.weekEndAt,
        evaluationAt: input.evaluationAt ?? new Date(),
        eligibilityStatus: eligibility.status,
        skipReason: eligibility.skipReason,
        readyCandidateCountSnapshot: readyCandidateCount,
        weeklyRequiredCandidatesSnapshot: weeklyRequiredCandidates,
        targetPoolSizeSnapshot: targetPoolSize,
        deficitCount
      }
    });

    const sufficiencyStatus = computePoolSufficiencyStatus(
      readyCandidateCount,
      weeklyRequiredCandidates,
      targetPoolSize
    );

    await this.prisma.client.campaignPoolSufficiencySnapshot.create({
      data: {
        campaignId: input.campaignId,
        readyCandidateCount,
        weeklyRequiredCandidates,
        targetPoolSize,
        deficitCount,
        sufficiencyStatus,
        computedAt: input.evaluationAt ?? new Date()
      }
    });

    return evaluation;
  }

  private evaluateEligibilityForCampaign(input: {
    campaign: { status: unknown; laneMode: unknown; pausedAt: unknown };
    profile: { isEnabled: unknown };
  }) {
    const eligibility = evaluateReplenishmentEligibility({
      campaignStatus: String(input.campaign.status),
      laneMode: (input.campaign.laneMode as "A" | "B" | "DUAL" | null) ?? null,
      isPaused: Boolean(input.campaign.pausedAt) || String(input.campaign.status) === "PAUSED",
      replenishmentProfileEnabled: Boolean(input.profile.isEnabled),
      discoveryConfigPresent: true,
      openAiConfigured: true,
      openAiWebSearchEnabled: true,
      hasValidSendingSubstrate: true
    });

    return {
      status: eligibility.status as ReplenishmentEligibilityStatus,
      skipReason: (eligibility.skipReason as ReplenishmentSkipReason | undefined) ?? undefined
    };
  }
}

