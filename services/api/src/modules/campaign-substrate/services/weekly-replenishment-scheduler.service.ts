import { Injectable } from "@nestjs/common";
import { BackgroundJobStatus, BackgroundJobType, CampaignStatus, ReplenishmentEligibilityStatus } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

export function startOfIsoWeekUtc(input: Date): Date {
  const d = new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
  const day = d.getUTCDay();
  const isoDay = day === 0 ? 7 : day;
  d.setUTCDate(d.getUTCDate() - (isoDay - 1));
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export function shouldQueueWeeklyEvaluation(existingEvaluationCount: number): boolean {
  return existingEvaluationCount <= 0;
}

@Injectable()
export class WeeklyReplenishmentSchedulerService {
  constructor(private readonly prisma: PrismaService) {}

  async queueDueWeeklyEvaluations(now = new Date()) {
    const weekStartAt = startOfIsoWeekUtc(now);
    const weekEndAt = new Date(weekStartAt);
    weekEndAt.setUTCDate(weekStartAt.getUTCDate() + 7);

    const profiles = await this.prisma.client.campaignReplenishmentProfile.findMany({
      where: {
        isEnabled: true,
        campaign: {
          status: CampaignStatus.ACTIVE,
          laneMode: { in: ["B", "DUAL"] }
        }
      },
      include: { campaign: true }
    });

    let queued = 0;
    for (const profile of profiles) {
      const existing = await this.prisma.client.weeklyReplenishmentEvaluation.findUnique({
        where: {
          campaignId_campaignReplenishmentProfileId_weekStartAt: {
            campaignId: profile.campaignId,
            campaignReplenishmentProfileId: profile.id,
            weekStartAt
          }
        }
      });
      if (!shouldQueueWeeklyEvaluation(existing ? 1 : 0)) continue;

      const evaluation = await this.prisma.client.weeklyReplenishmentEvaluation.create({
        data: {
          campaignId: profile.campaignId,
          campaignReplenishmentProfileId: profile.id,
          weekStartAt,
          weekEndAt,
          evaluationAt: now,
          eligibilityStatus: ReplenishmentEligibilityStatus.ELIGIBLE,
          readyCandidateCountSnapshot: 0,
          weeklyRequiredCandidatesSnapshot: profile.weeklyRequiredCandidates,
          targetPoolSizeSnapshot: profile.targetPoolSize,
          deficitCount: profile.targetPoolSize
        }
      });

      await this.prisma.client.backgroundJob.create({
        data: {
          campaignId: profile.campaignId,
          jobType: BackgroundJobType.WEEKLY_REPLENISHMENT,
          status: BackgroundJobStatus.QUEUED,
          scheduledAt: now,
          payloadJson: {
            campaignId: profile.campaignId,
            campaignReplenishmentProfileId: profile.id,
            weeklyReplenishmentEvaluationId: evaluation.id,
            timezone: profile.timezoneSnapshot,
            weeklyAnchorDay: profile.weeklyAnchorDay,
            weeklyAnchorTime: profile.weeklyAnchorTime
          }
        }
      });

      queued += 1;
    }

    return {
      weekStartAt,
      weekEndAt,
      queued
    };
  }
}

