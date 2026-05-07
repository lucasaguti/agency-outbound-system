import { Injectable } from "@nestjs/common";
import { BackgroundJobStatus, BackgroundJobType, CampaignStatus, ReplenishmentEligibilityStatus } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { WeeklyReplenishmentEvaluationService } from "./weekly-replenishment-evaluation.service";
import { WeeklyReplenishmentRunService } from "./weekly-replenishment-run.service";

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
  private asString(value: unknown): string | undefined {
    return typeof value === "string" ? value : undefined;
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly evaluationService: WeeklyReplenishmentEvaluationService,
    private readonly runService: WeeklyReplenishmentRunService
  ) {}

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
      const campaignId = this.asString(profile.campaignId);
      const profileId = this.asString(profile.id);
      if (!campaignId || !profileId) continue;

      const existing = await this.prisma.client.weeklyReplenishmentEvaluation.findUnique({
        where: {
          campaignId_campaignReplenishmentProfileId_weekStartAt: {
            campaignId,
            campaignReplenishmentProfileId: profileId,
            weekStartAt
          }
        }
      });
      if (!shouldQueueWeeklyEvaluation(existing ? 1 : 0)) continue;

      const evaluation = await this.evaluationService.createOrGetWeeklyEvaluation({
        campaignId,
        campaignReplenishmentProfileId: profileId,
        weekStartAt,
        weekEndAt,
        evaluationAt: now
      });
      const evaluationId = this.asString(evaluation.id);
      if (!evaluationId) continue;
      await this.runService.createRunForEvaluation(evaluationId);

      queued += 1;
    }

    return {
      weekStartAt,
      weekEndAt,
      queued
    };
  }
}

