import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { WeeklyReplenishmentStatus } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { WeeklyReplenishmentPipelineService } from "./weekly-replenishment-pipeline.service";

function computeNextAnchor(input: { weeklyAnchorDay?: string | null; weeklyAnchorTime?: string | null; from?: Date }) {
  const now = input.from ?? new Date();
  const parsed = String(input.weeklyAnchorTime ?? "00:05")
    .split(":")
    .map((v) => Number(v));
  const h = parsed[0];
  const m = parsed[1];
  const hour: number = Number.isFinite(h) ? (h as number) : 0;
  const minute: number = Number.isFinite(m) ? (m as number) : 5;
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);
  const dayMap: Record<string, number> = {
    SUNDAY: 0,
    MONDAY: 1,
    TUESDAY: 2,
    WEDNESDAY: 3,
    THURSDAY: 4,
    FRIDAY: 5,
    SATURDAY: 6
  };
  const targetDow = dayMap[String(input.weeklyAnchorDay ?? "MONDAY").toUpperCase()] ?? 1;
  const curDow = next.getDay();
  let delta = (targetDow - curDow + 7) % 7;
  if (delta === 0 && next <= now) delta = 7;
  next.setDate(next.getDate() + delta);
  return next;
}

@Injectable()
export class ReplenishmentApiService {
  private asString(value: unknown): string | undefined {
    return typeof value === "string" && value.trim().length > 0 ? value : undefined;
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly pipelineService: WeeklyReplenishmentPipelineService
  ) {}

  async getCampaignReplenishmentSummary(campaignId: string) {
    const campaign = await this.prisma.client.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException("campaign_not_found");

    const [profile, latestEvaluation, latestRun, latestSufficiency] = await Promise.all([
      this.prisma.client.campaignReplenishmentProfile.findUnique({ where: { campaignId } }),
      this.prisma.client.weeklyReplenishmentEvaluation.findFirst({ where: { campaignId }, orderBy: { createdAt: "desc" } }),
      this.prisma.client.weeklyReplenishmentRun.findFirst({ where: { campaignId }, orderBy: { createdAt: "desc" } }),
      this.prisma.client.campaignPoolSufficiencySnapshot.findFirst({ where: { campaignId }, orderBy: { computedAt: "desc" } })
    ]);

    return {
      campaignId,
      isApplicable: campaign.laneMode === "B" || campaign.laneMode === "DUAL",
      profile: profile
        ? {
            isEnabled: profile.isEnabled,
            applicableLaneSource: profile.applicableLaneSource,
            weeklyRequiredCandidates: profile.weeklyRequiredCandidates,
            targetPoolSize: profile.targetPoolSize
          }
        : null,
      latestEvaluation,
      latestRun,
      poolSufficiency: latestSufficiency,
      nextScheduledAt: profile
        ? computeNextAnchor({
            weeklyAnchorDay: this.asString(profile.weeklyAnchorDay) ?? null,
            weeklyAnchorTime: this.asString(profile.weeklyAnchorTime) ?? null
          }).toISOString()
        : null
    };
  }

  async listCampaignReplenishmentRuns(campaignId: string, page = 1, pageSize = 25) {
    const skip = Math.max(0, (page - 1) * pageSize);
    const take = Math.min(100, Math.max(1, pageSize));
    const rows = await this.prisma.client.weeklyReplenishmentRun.findMany({
      where: { campaignId },
      include: { evaluation: true },
      orderBy: { createdAt: "desc" },
      skip,
      take
    });
    return {
      campaignId,
      page,
      pageSize: take,
      rows: rows.map((r) => ({
        id: r.id,
        weekStartAt: r.evaluation.weekStartAt,
        weekEndAt: r.evaluation.weekEndAt,
        status: r.status,
        requestedCandidateCount: r.requestedCandidateCount,
        insertedCount: r.insertedCount,
        rejectedCount: r.rejectedCount,
        suppressedCount: r.suppressedCount,
        reason: r.skipReason ?? r.failureReason ?? null,
        completedAt: r.completedAt
      }))
    };
  }

  async getReplenishmentRunDetail(runId: string) {
    const run = await this.prisma.client.weeklyReplenishmentRun.findUnique({
      where: { id: runId },
      include: {
        evaluation: true,
        laneBSourceRun: true,
        laneBNormalizationRun: true,
        populationRecord: true
      }
    });
    if (!run) throw new NotFoundException("replenishment_run_not_found");
    return run;
  }

  async getCampaignPoolSufficiency(campaignId: string) {
    const snapshot = await this.prisma.client.campaignPoolSufficiencySnapshot.findFirst({
      where: { campaignId },
      orderBy: { computedAt: "desc" }
    });
    if (!snapshot) throw new NotFoundException("pool_sufficiency_not_found");
    return snapshot;
  }

  async retryLatestFailedRun(campaignId: string, authContext: { userId: string; role: "ADMIN"; sessionId: string }) {
    if (!authContext?.userId || authContext.role !== "ADMIN") throw new BadRequestException("admin_context_required");
    const run = await this.prisma.client.weeklyReplenishmentRun.findFirst({
      where: { campaignId, status: WeeklyReplenishmentStatus.FAILED },
      orderBy: { createdAt: "desc" }
    });
    if (!run) throw new BadRequestException("latest_failed_run_required");
    const runId = this.asString(run.id);
    if (!runId) throw new BadRequestException("latest_failed_run_id_missing");
    await this.prisma.client.weeklyReplenishmentRun.update({
      where: { id: runId },
      data: {
        status: WeeklyReplenishmentStatus.QUEUED,
        failureReason: null,
        completedAt: null,
        startedAt: null
      }
    });
    return this.pipelineService.executeRun(runId, authContext);
  }
}

