import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { CandidatePoolPopulationType, CandidatePoolStatus } from "@repo/db";
import type { Prisma } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import type { RequestContext } from "../../auth/session-auth.types";
import type { NormalizedCandidateDto } from "../dto/normalized-candidate.dto";
import { CandidateDedupeService } from "./candidate-dedupe.service";

@Injectable()
export class CandidatePoolPopulationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dedupeService: CandidateDedupeService
  ) {}

  private asNumber(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
  }

  private toJson(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value ?? {})) as Prisma.InputJsonValue;
  }

  async populateForLaunch(input: {
    campaignId: string;
    campaignLaunchRecordId: string;
    sourceRunId: string;
    laneModeSnapshot: "A" | "B" | "DUAL";
    candidates: NormalizedCandidateDto[];
    context: RequestContext | undefined;
  }) {
    if (!input.context?.userId || input.context.role !== "ADMIN") {
      throw new BadRequestException("admin_context_required");
    }

    const [campaign, launchRecord] = await Promise.all([
      this.prisma.client.campaign.findUnique({
        where: { id: input.campaignId },
        include: { dispatchSchedule: true }
      }),
      this.prisma.client.campaignLaunchRecord.findUnique({ where: { id: input.campaignLaunchRecordId } })
    ]);

    if (!campaign) throw new NotFoundException("Campaign not found");
    if (String(campaign.status) !== "LAUNCHED") throw new BadRequestException("campaign_not_launched");
    if (!launchRecord || launchRecord.status !== "ACCEPTED") {
      throw new BadRequestException("accepted_launch_record_required");
    }

    const dedupe = await this.dedupeService.resolveForCampaign({
      campaignId: input.campaignId,
      candidateSourceRunId: input.sourceRunId,
      candidates: input.candidates
    });

    const insertable = dedupe.filter((row) => row.decision === "INSERT");
    if (insertable.length > 0) {
      await this.prisma.client.outboundCandidate.createMany({
        data: insertable.map((row) => ({
          campaignId: input.campaignId,
          candidateSourceRunId: input.sourceRunId,
          candidateNormalizationRunId: row.candidate.normalizationRunId ?? null,
          sourceLane: row.candidate.laneSource,
          status: CandidatePoolStatus.READY,
          dedupeFingerprint: row.fingerprint!,
          accountName: row.candidate.organizationName ?? null,
          websiteOrDomain: row.candidate.organizationDomain ?? row.candidate.organizationWebsite ?? null,
          firstName: row.candidate.fullName?.split(" ")[0] ?? null,
          lastName: row.candidate.fullName?.split(" ").slice(1).join(" ") || null,
          title: row.candidate.roleTitle ?? null,
          email: row.candidate.workEmail ?? null,
          location: row.candidate.organizationGeography ?? null,
          normalizedPayloadJson: this.toJson(row.candidate.qualityMetadataJson ?? {}),
          provenanceJson: this.toJson(row.candidate.provenanceJson ?? {})
        }))
      });
    }

    const insertedCount = insertable.length;
    const rejectedCount = dedupe.filter((row) => row.decision === "REJECT").length;
    const suppressedCount = dedupe.filter((row) => row.decision === "SUPPRESS").length;

    const populationRecord = await this.prisma.client.candidatePoolPopulationRecord.create({
      data: {
        campaignId: input.campaignId,
        campaignLaunchRecordId: input.campaignLaunchRecordId,
        candidateSourceRunId: input.sourceRunId,
        insertedCount,
        rejectedCount,
        suppressedCount,
        diagnosticsJson: {
          launchedLaneModeSnapshot: input.laneModeSnapshot,
          completedAt: new Date().toISOString(),
          actorUserId: input.context.userId
        }
      }
    });

    const statusCounts = await this.prisma.client.outboundCandidate.groupBy({
      by: ["status"],
      where: { campaignId: input.campaignId },
      _count: { _all: true }
    });
    const countByStatus = new Map<string, number>(statusCounts.map((row) => [row.status, row._count._all]));

    await this.prisma.client.campaignCandidatePoolSummary.upsert({
      where: { campaignId: input.campaignId },
      create: {
        campaignId: input.campaignId,
        totalCandidates: [...countByStatus.values()].reduce((sum, n) => sum + n, 0),
        pendingCount: countByStatus.get("PENDING") ?? 0,
        readyCount: countByStatus.get("READY") ?? 0,
        rejectedCount,
        suppressedCount,
        dispatchedCount: countByStatus.get("DISPATCHED") ?? 0,
        repliedCount: countByStatus.get("REPLIED") ?? 0,
        latestSourceRunId: input.sourceRunId,
        lastPopulatedAt: new Date(),
        summaryVersion: 1
      },
      update: {
        totalCandidates: [...countByStatus.values()].reduce((sum, n) => sum + n, 0),
        pendingCount: countByStatus.get("PENDING") ?? 0,
        readyCount: countByStatus.get("READY") ?? 0,
        rejectedCount,
        suppressedCount,
        dispatchedCount: countByStatus.get("DISPATCHED") ?? 0,
        repliedCount: countByStatus.get("REPLIED") ?? 0,
        latestSourceRunId: input.sourceRunId,
        lastPopulatedAt: new Date()
      }
    });

    const dailyDispatchTarget = this.asNumber(campaign.dispatchSchedule?.dailyDispatchTarget) ?? 0;
    const activeDispatchDaysCount = this.asNumber(campaign.dispatchSchedule?.activeDispatchDaysCount) ?? 0;
    const weeklyRequiredCandidates = dailyDispatchTarget * activeDispatchDaysCount;
    const targetPoolSize = Math.round(weeklyRequiredCandidates * 1.2);

    await this.prisma.client.campaignPoolTarget.upsert({
      where: { campaignId: input.campaignId },
      create: {
        campaignId: input.campaignId,
        targetReadyCount: targetPoolSize,
        maxPendingCount: weeklyRequiredCandidates,
        strategyNotes: `weeklyRequiredCandidates=${weeklyRequiredCandidates}; targetPoolSize=${targetPoolSize}`
      },
      update: {
        targetReadyCount: targetPoolSize,
        maxPendingCount: weeklyRequiredCandidates,
        strategyNotes: `weeklyRequiredCandidates=${weeklyRequiredCandidates}; targetPoolSize=${targetPoolSize}`
      }
    });

    return {
      campaignId: input.campaignId,
      campaignLaunchRecordId: input.campaignLaunchRecordId,
      sourceRunId: input.sourceRunId,
      insertedCount,
      rejectedCount,
      suppressedCount,
      populationRecordId: populationRecord.id
    };
  }

  async populateForWeeklyReplenishment(input: {
    campaignId: string;
    sourceRunId: string;
    laneModeSnapshot: "B" | "DUAL";
    candidates: NormalizedCandidateDto[];
    context: RequestContext | undefined;
  }) {
    if (!input.context?.userId || input.context.role !== "ADMIN") {
      throw new BadRequestException("admin_context_required");
    }

    const dedupe = await this.dedupeService.resolveForCampaign({
      campaignId: input.campaignId,
      candidateSourceRunId: input.sourceRunId,
      candidates: input.candidates
    });

    const insertable = dedupe.filter((row) => row.decision === "INSERT");
    if (insertable.length > 0) {
      await this.prisma.client.outboundCandidate.createMany({
        data: insertable.map((row) => ({
          campaignId: input.campaignId,
          candidateSourceRunId: input.sourceRunId,
          candidateNormalizationRunId: row.candidate.normalizationRunId ?? null,
          sourceLane: row.candidate.laneSource,
          status: CandidatePoolStatus.READY,
          dedupeFingerprint: row.fingerprint!,
          accountName: row.candidate.organizationName ?? null,
          websiteOrDomain: row.candidate.organizationDomain ?? row.candidate.organizationWebsite ?? null,
          firstName: row.candidate.fullName?.split(" ")[0] ?? null,
          lastName: row.candidate.fullName?.split(" ").slice(1).join(" ") || null,
          title: row.candidate.roleTitle ?? null,
          email: row.candidate.workEmail ?? null,
          location: row.candidate.organizationGeography ?? null,
          normalizedPayloadJson: this.toJson(row.candidate.qualityMetadataJson ?? {}),
          provenanceJson: this.toJson(row.candidate.provenanceJson ?? {})
        }))
      });
    }

    const insertedCount = insertable.length;
    const rejectedCount = dedupe.filter((row) => row.decision === "REJECT").length;
    const suppressedCount = dedupe.filter((row) => row.decision === "SUPPRESS").length;

    const populationRecord = await this.prisma.client.candidatePoolPopulationRecord.create({
      data: {
        campaignId: input.campaignId,
        candidateSourceRunId: input.sourceRunId,
        populationType: CandidatePoolPopulationType.WEEKLY_REPLENISHMENT,
        insertedCount,
        rejectedCount,
        suppressedCount,
        diagnosticsJson: {
          launchedLaneModeSnapshot: input.laneModeSnapshot,
          completedAt: new Date().toISOString(),
          actorUserId: input.context.userId
        }
      }
    });

    return {
      campaignId: input.campaignId,
      sourceRunId: input.sourceRunId,
      insertedCount,
      rejectedCount,
      suppressedCount,
      populationRecordId: populationRecord.id
    };
  }
}

