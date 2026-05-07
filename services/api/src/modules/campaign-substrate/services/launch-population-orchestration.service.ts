import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import type { RequestContext } from "../../auth/session-auth.types";
import { LaneANormalizationService } from "./lane-a-normalization.service";
import { LaneBIdentificationService } from "./lane-b-identification.service";
import { CandidatePoolPopulationService } from "./candidate-pool-population.service";

@Injectable()
export class LaunchPopulationOrchestrationService {
  private asString(value: unknown): string | undefined {
    return typeof value === "string" && value.trim().length > 0 ? value : undefined;
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly laneAService: LaneANormalizationService,
    private readonly laneBService: LaneBIdentificationService,
    private readonly poolPopulationService: CandidatePoolPopulationService
  ) {}

  async orchestrateLaunchPopulation(campaignId: string, context: RequestContext | undefined) {
    if (!context?.userId || context.role !== "ADMIN") {
      throw new BadRequestException("admin_context_required");
    }

    const campaign = await this.prisma.client.campaign.findUnique({
      where: { id: campaignId },
      include: {
        launchRecords: {
          where: { status: "ACCEPTED" },
          orderBy: { createdAt: "desc" },
          take: 1
        }
      }
    });
    if (!campaign) throw new NotFoundException("Campaign not found");
    if (String(campaign.status) !== "LAUNCHED") throw new BadRequestException("campaign_not_launched");

    const latestAcceptedLaunchRecord = campaign.launchRecords[0];
    if (!latestAcceptedLaunchRecord) throw new BadRequestException("accepted_launch_record_required");
    const launchRecordId = this.asString(latestAcceptedLaunchRecord.id);
    if (!launchRecordId) throw new BadRequestException("accepted_launch_record_id_missing");

    const existingPopulation = await this.prisma.client.candidatePoolPopulationRecord.findFirst({
      where: {
        campaignId,
        campaignLaunchRecordId: launchRecordId
      },
      orderBy: { createdAt: "desc" }
    });
    if (existingPopulation) {
      return {
        idempotent: true,
        campaignId,
        campaignLaunchRecordId: launchRecordId,
        populationRecordId: existingPopulation.id,
        insertedCount: existingPopulation.insertedCount,
        rejectedCount: existingPopulation.rejectedCount,
        suppressedCount: existingPopulation.suppressedCount,
        campaignStatus: campaign.status
      };
    }

    const laneMode = (campaign.laneMode as "A" | "B" | "DUAL" | null) ?? "A";
    const laneResults: Array<{
      lane: "A" | "B";
      ok: boolean;
      sourceRunId?: string;
      candidatesCount: number;
      candidates: any[];
      error?: string;
    }> = [];

    if (laneMode === "A" || laneMode === "DUAL") {
      try {
        const laneA = await this.laneAService.runLaunchNormalization(campaignId, context);
        laneResults.push({ lane: "A", ok: true, sourceRunId: laneA.sourceRunId, candidatesCount: laneA.candidates.length, candidates: laneA.candidates });
      } catch (error) {
        laneResults.push({
          lane: "A",
          ok: false,
          candidatesCount: 0,
          candidates: [],
          error: error instanceof Error ? error.message : "lane_a_failed"
        });
      }
    }

    if (laneMode === "B" || laneMode === "DUAL") {
      try {
        const laneB = await this.laneBService.runLaunchIdentification(campaignId, context);
        laneResults.push({ lane: "B", ok: true, sourceRunId: laneB.sourceRunId, candidatesCount: laneB.candidates.length, candidates: laneB.candidates });
      } catch (error) {
        laneResults.push({
          lane: "B",
          ok: false,
          candidatesCount: 0,
          candidates: [],
          error: error instanceof Error ? error.message : "lane_b_failed"
        });
      }
    }

    const successful = laneResults.filter((row) => row.ok);
    if (successful.length === 0) {
      throw new BadRequestException(`launch_population_failed:${laneResults.map((r) => `${r.lane}:${r.error ?? "failed"}`).join(";")}`);
    }

    const mergedCandidates = successful.flatMap((row) => row.candidates);
    const canonicalSourceRunId = successful[0]?.sourceRunId ?? "UNSET";

    const population = await this.poolPopulationService.populateForLaunch({
      campaignId,
      campaignLaunchRecordId: launchRecordId,
      sourceRunId: canonicalSourceRunId,
      laneModeSnapshot: laneMode,
      candidates: mergedCandidates,
      context
    });

    return {
      idempotent: false,
      campaignId,
      campaignLaunchRecordId: launchRecordId,
      laneMode,
      laneResults,
      partial: laneMode === "DUAL" && successful.length === 1,
      population,
      campaignStatus: campaign.status
    };
  }
}

