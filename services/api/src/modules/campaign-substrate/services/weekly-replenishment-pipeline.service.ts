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
  private asString(value: unknown): string | undefined {
    return typeof value === "string" ? value : undefined;
  }

  private asNumber(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
  }

  private asLaneMode(value: unknown): "A" | "B" | "DUAL" | null {
    return value === "A" || value === "B" || value === "DUAL" ? value : null;
  }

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
    const resolvedRunId = this.asString(run.id) ?? "";
    const resolvedCampaignId = this.asString(run.campaignId) ?? "";
    const requestedCandidateCount = this.asNumber(run.requestedCandidateCount) ?? 0;

    if (String(run.status) === "SKIPPED" || String(run.status) === "SUCCEEDED") return run;

    const laneMode = this.asLaneMode(run.campaign.laneMode);
    if (!shouldExecuteLaneBForWeeklyReplenishment(laneMode)) {
      return this.prisma.client.weeklyReplenishmentRun.update({
        where: { id: resolvedRunId },
        data: {
          status: WeeklyReplenishmentStatus.SKIPPED,
          skipReason: ReplenishmentSkipReason.NOT_APPLICABLE_LANE_A,
          completedAt: new Date()
        }
      });
    }

    try {
      await this.runService.markRunning(resolvedRunId);

      const laneB = await this.laneBIdentificationService.runWeeklyReplenishmentIdentification({
        campaignId: resolvedCampaignId,
        requestedCandidateCount,
        context
      });
      const laneBSourceRunId = this.asString(laneB.sourceRunId) ?? "";
      const laneBNormalizationRunId = this.asString(laneB.normalizationRunId) ?? null;

      const population = await this.populationService.populateForWeeklyReplenishment({
        campaignId: resolvedCampaignId,
        sourceRunId: laneBSourceRunId,
        laneModeSnapshot: laneMode === "DUAL" ? "DUAL" : "B",
        candidates: laneB.candidates,
        context
      });
      const populationRecordId = this.asString(population.populationRecordId) ?? null;

      return this.prisma.client.weeklyReplenishmentRun.update({
        where: { id: resolvedRunId },
        data: {
          status: WeeklyReplenishmentStatus.SUCCEEDED,
          laneBSourceRunId,
          laneBNormalizationRunId,
          populationRecordId,
          insertedCount: population.insertedCount,
          rejectedCount: population.rejectedCount,
          suppressedCount: population.suppressedCount,
          completedAt: new Date()
        }
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "weekly_replenishment_pipeline_failed";
      return this.prisma.client.weeklyReplenishmentRun.update({
        where: { id: resolvedRunId },
        data: {
          status: WeeklyReplenishmentStatus.FAILED,
          failureReason: reason,
          completedAt: new Date()
        }
      });
    }
  }
}

