import { BadRequestException, Injectable } from "@nestjs/common";
import { ReplenishmentSkipReason, WeeklyReplenishmentStatus } from "@repo/db";
import type { RequestContext } from "../../auth/session-auth.types";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { LaneBIdentificationService } from "./lane-b-identification.service";
import { CandidatePoolPopulationService } from "./candidate-pool-population.service";
import { WeeklyReplenishmentRunService } from "./weekly-replenishment-run.service";

export function shouldExecuteLaneBForWeeklyReplenishment(laneMode: "A" | "B" | "DUAL" | null | undefined): boolean {
  return laneMode === "B" || laneMode === "DUAL";
}

@Injectable()
export class WeeklyReplenishmentPipelineService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly runService: WeeklyReplenishmentRunService,
    private readonly laneBIdentificationService: LaneBIdentificationService,
    private readonly populationService: CandidatePoolPopulationService
  ) {}

  async executeRun(runId: string, context: RequestContext | undefined) {
    const run = await this.prisma.client.weeklyReplenishmentRun.findUnique({
      where: { id: runId },
      include: {
        campaign: true,
        replenishmentProfile: true,
        evaluation: true
      }
    });
    if (!run) throw new BadRequestException("weekly_replenishment_run_not_found");

    if (String(run.status) === "SKIPPED" || String(run.status) === "SUCCEEDED") return run;

    if (!shouldExecuteLaneBForWeeklyReplenishment((run.campaign.laneMode as "A" | "B" | "DUAL" | null) ?? null)) {
      return this.prisma.client.weeklyReplenishmentRun.update({
        where: { id: run.id },
        data: {
          status: WeeklyReplenishmentStatus.SKIPPED,
          skipReason: ReplenishmentSkipReason.NOT_APPLICABLE_LANE_A,
          completedAt: new Date()
        }
      });
    }

    try {
      await this.runService.markRunning(run.id);

      const laneB = await this.laneBIdentificationService.runWeeklyReplenishmentIdentification({
        campaignId: run.campaignId,
        requestedCandidateCount: run.requestedCandidateCount,
        context
      });

      const population = await this.populationService.populateForWeeklyReplenishment({
        campaignId: run.campaignId,
        sourceRunId: laneB.sourceRunId,
        laneModeSnapshot: (run.campaign.laneMode as "B" | "DUAL") ?? "B",
        candidates: laneB.candidates,
        context
      });

      return this.prisma.client.weeklyReplenishmentRun.update({
        where: { id: run.id },
        data: {
          status: WeeklyReplenishmentStatus.SUCCEEDED,
          laneBSourceRunId: laneB.sourceRunId,
          laneBNormalizationRunId: laneB.normalizationRunId,
          populationRecordId: population.populationRecordId,
          insertedCount: population.insertedCount,
          rejectedCount: population.rejectedCount,
          suppressedCount: population.suppressedCount,
          completedAt: new Date()
        }
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "weekly_replenishment_pipeline_failed";
      return this.prisma.client.weeklyReplenishmentRun.update({
        where: { id: run.id },
        data: {
          status: WeeklyReplenishmentStatus.FAILED,
          failureReason: reason,
          completedAt: new Date()
        }
      });
    }
  }
}

