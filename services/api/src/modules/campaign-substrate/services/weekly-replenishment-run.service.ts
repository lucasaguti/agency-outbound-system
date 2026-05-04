import { Injectable } from "@nestjs/common";
import {
  BackgroundJobStatus,
  BackgroundJobType,
  ReplenishmentSkipReason,
  WeeklyReplenishmentStatus,
  type WeeklyReplenishmentEvaluation
} from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

@Injectable()
export class WeeklyReplenishmentRunService {
  constructor(private readonly prisma: PrismaService) {}

  async createRunForEvaluation(evaluationId: string) {
    const evaluation = await this.prisma.client.weeklyReplenishmentEvaluation.findUnique({
      where: { id: evaluationId },
      include: {
        campaign: true,
        replenishmentProfile: true
      }
    });
    if (!evaluation) {
      throw new Error("weekly_replenishment_evaluation_not_found");
    }

    const existingRun = await this.prisma.client.weeklyReplenishmentRun.findFirst({
      where: {
        campaignId: evaluation.campaignId,
        weeklyReplenishmentEvaluationId: evaluation.id
      }
    });
    if (existingRun) {
      return existingRun;
    }

    if (String(evaluation.eligibilityStatus) !== "ELIGIBLE") {
      return this.prisma.client.weeklyReplenishmentRun.create({
        data: {
          campaignId: evaluation.campaignId,
          campaignReplenishmentProfileId: evaluation.campaignReplenishmentProfileId,
          weeklyReplenishmentEvaluationId: evaluation.id,
          status: WeeklyReplenishmentStatus.SKIPPED,
          skipReason: evaluation.skipReason ?? ReplenishmentSkipReason.CAMPAIGN_NOT_ACTIVE,
          requestedCandidateCount: 0,
          insertedCount: 0,
          rejectedCount: 0,
          suppressedCount: 0,
          startedAt: new Date(),
          completedAt: new Date()
        }
      });
    }

    if (evaluation.deficitCount <= 0) {
      return this.prisma.client.weeklyReplenishmentRun.create({
        data: {
          campaignId: evaluation.campaignId,
          campaignReplenishmentProfileId: evaluation.campaignReplenishmentProfileId,
          weeklyReplenishmentEvaluationId: evaluation.id,
          status: WeeklyReplenishmentStatus.SKIPPED,
          skipReason: ReplenishmentSkipReason.TARGET_ALREADY_MET,
          requestedCandidateCount: 0,
          insertedCount: 0,
          rejectedCount: 0,
          suppressedCount: 0,
          startedAt: new Date(),
          completedAt: new Date()
        }
      });
    }

    const run = await this.prisma.client.weeklyReplenishmentRun.create({
      data: {
        campaignId: evaluation.campaignId,
        campaignReplenishmentProfileId: evaluation.campaignReplenishmentProfileId,
        weeklyReplenishmentEvaluationId: evaluation.id,
        status: WeeklyReplenishmentStatus.QUEUED,
        requestedCandidateCount: evaluation.deficitCount,
        insertedCount: 0,
        rejectedCount: 0,
        suppressedCount: 0
      }
    });

    await this.prisma.client.backgroundJob.create({
      data: {
        campaignId: evaluation.campaignId,
        jobType: BackgroundJobType.WEEKLY_REPLENISHMENT,
        status: BackgroundJobStatus.QUEUED,
        scheduledAt: new Date(),
        payloadJson: {
          weeklyReplenishmentRunId: run.id,
          weeklyReplenishmentEvaluationId: evaluation.id,
          requestedCandidateCount: evaluation.deficitCount
        }
      }
    });

    return run;
  }

  async markRunning(runId: string) {
    return this.patchStatus(runId, WeeklyReplenishmentStatus.RUNNING, { startedAt: new Date() });
  }

  async markSucceeded(runId: string, counts?: { insertedCount?: number; rejectedCount?: number; suppressedCount?: number }) {
    return this.patchStatus(runId, WeeklyReplenishmentStatus.SUCCEEDED, {
      completedAt: new Date(),
      insertedCount: counts?.insertedCount ?? undefined,
      rejectedCount: counts?.rejectedCount ?? undefined,
      suppressedCount: counts?.suppressedCount ?? undefined
    });
  }

  async markFailed(runId: string, failureReason: string) {
    return this.patchStatus(runId, WeeklyReplenishmentStatus.FAILED, {
      completedAt: new Date(),
      failureReason
    });
  }

  private async patchStatus(
    runId: string,
    status: WeeklyReplenishmentStatus,
    patch: {
      startedAt?: Date;
      completedAt?: Date;
      insertedCount?: number;
      rejectedCount?: number;
      suppressedCount?: number;
      failureReason?: string;
    }
  ) {
    return this.prisma.client.weeklyReplenishmentRun.update({
      where: { id: runId },
      data: {
        status,
        startedAt: patch.startedAt,
        completedAt: patch.completedAt,
        insertedCount: patch.insertedCount,
        rejectedCount: patch.rejectedCount,
        suppressedCount: patch.suppressedCount,
        failureReason: patch.failureReason
      }
    });
  }

  static shouldCreateCandidateSourceRun(evaluation: Pick<WeeklyReplenishmentEvaluation, "deficitCount" | "eligibilityStatus">) {
    return String(evaluation.eligibilityStatus) === "ELIGIBLE" && evaluation.deficitCount > 0;
  }
}

