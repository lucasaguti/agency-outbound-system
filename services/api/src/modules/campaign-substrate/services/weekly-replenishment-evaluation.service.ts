import { Injectable } from "@nestjs/common";
import {
  CandidatePoolStatus,
  ReplenishmentEligibilityStatus,
  ReplenishmentSkipReason,
  type Campaign,
  type CampaignReplenishmentProfile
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

    const eligibility = this.evaluateEligibilityForCampaign({ campaign, profile });
    const deficitCount = computeDeficit(profile.targetPoolSize, readyCandidateCount);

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
        weeklyRequiredCandidatesSnapshot: profile.weeklyRequiredCandidates,
        targetPoolSizeSnapshot: profile.targetPoolSize,
        deficitCount
      }
    });

    const sufficiencyStatus = computePoolSufficiencyStatus(
      readyCandidateCount,
      profile.weeklyRequiredCandidates,
      profile.targetPoolSize
    );

    await this.prisma.client.campaignPoolSufficiencySnapshot.create({
      data: {
        campaignId: input.campaignId,
        readyCandidateCount,
        weeklyRequiredCandidates: profile.weeklyRequiredCandidates,
        targetPoolSize: profile.targetPoolSize,
        deficitCount,
        sufficiencyStatus,
        computedAt: input.evaluationAt ?? new Date()
      }
    });

    return evaluation;
  }

  private evaluateEligibilityForCampaign(input: { campaign: Campaign; profile: CampaignReplenishmentProfile }) {
    const eligibility = evaluateReplenishmentEligibility({
      campaignStatus: String(input.campaign.status),
      laneMode: (input.campaign.laneMode as "A" | "B" | "DUAL" | null) ?? null,
      isPaused: Boolean(input.campaign.pausedAt) || String(input.campaign.status) === "PAUSED",
      replenishmentProfileEnabled: input.profile.isEnabled,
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

