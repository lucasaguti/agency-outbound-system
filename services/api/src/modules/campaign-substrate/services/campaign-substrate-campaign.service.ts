import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { CampaignStatus, SendingIdentityStatus, SubstrateCompletenessStatus } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import type { RequestContext } from "../../auth/session-auth.types";
import { UpsertCampaignDto } from "../dto/campaign.dto";
import { CampaignReplenishmentProfileService } from "./campaign-replenishment-profile.service";

@Injectable()
export class CampaignSubstrateCampaignService {
  private asString(value: unknown): string | undefined {
    return typeof value === "string" ? value : undefined;
  }

  private asNumber(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
  }

  private asBoolean(value: unknown): boolean | undefined {
    return typeof value === "boolean" ? value : undefined;
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly replenishmentProfileService: CampaignReplenishmentProfileService
  ) {}

  async getDashboard() {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [totalCampaigns, draftCampaigns, readyCampaigns, activeCampaigns, pausedCampaigns, sendingIdentities, totalSentToday, totalFailedDispatchesToday, rows] = await Promise.all([
      this.prisma.client.campaign.count(),
      this.prisma.client.campaign.count({ where: { status: CampaignStatus.DRAFT } }),
      this.prisma.client.campaign.count({ where: { status: CampaignStatus.APPROVED } }),
      this.prisma.client.campaign.count({ where: { status: CampaignStatus.ACTIVE } }),
      this.prisma.client.campaign.count({ where: { status: "PAUSED" as CampaignStatus } }),
      this.prisma.client.sendingIdentity.groupBy({ by: ["status"], _count: { _all: true } }),
      this.prisma.client.dispatchJob.count({
        where: {
          status: "SENT",
          sentAt: { gte: startOfToday }
        }
      }),
      this.prisma.client.dispatchJob.count({
        where: {
          status: "FAILED",
          failedAt: { gte: startOfToday }
        }
      }),
      this.prisma.client.campaign.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          substrateSnapshots: { orderBy: { computedAt: "desc" }, take: 1 },
          candidateSourceRuns: { orderBy: { createdAt: "desc" }, take: 2 },
          candidatePoolSummary: true,
          runtimeSummary: true,
          candidatePoolPopulationRecords: { orderBy: { createdAt: "desc" }, take: 1 },
          launchRecords: { orderBy: { createdAt: "desc" }, take: 1 },
          activationRecords: { orderBy: { createdAt: "desc" }, take: 1 }
        },
        take: 50
      })
    ]);

    const launchedCampaigns = rows.filter((row) => String(row.status) === "LAUNCHED").length;
    const campaignsWithPoolReady = rows.filter((row) => (this.asNumber(row.candidatePoolSummary?.readyCount) ?? 0) > 0).length;
    const campaignsWithPartialOrFailedPopulation = rows.filter((row) => {
      const sourceStatuses = row.candidateSourceRuns.map((run) => String(run.status));
      return sourceStatuses.includes("FAILED") || sourceStatuses.includes("PARTIAL");
    }).length;
    const totalReadyCandidates = rows.reduce((sum, row) => sum + (this.asNumber(row.candidatePoolSummary?.readyCount) ?? 0), 0);

    return {
      totalCampaigns,
      draftCampaigns,
      readyCampaigns,
      launchedCampaigns,
      activeCampaigns,
      pausedCampaigns,
      campaignsWithPoolReady,
      campaignsWithPartialOrFailedPopulation,
      totalReadyCandidates,
      totalSentToday,
      totalFailedDispatchesToday,
      sendingIdentitySummary: sendingIdentities,
      rows: rows.map((row) => ({
        id: this.asString(row.id),
        campaignName: row.campaignName,
        status: row.status,
        laneMode: row.laneMode,
        launchStatus: row.launchRecords[0]?.status ?? "NONE",
        activationStatus: row.activationRecords[0]?.status ?? row.runtimeSummary?.activationStatus ?? "NONE",
        latestPopulationStatus: (() => {
          const statuses = row.candidateSourceRuns.map((run) => String(run.status));
          if (statuses.includes("FAILED")) return "FAILED";
          if (statuses.includes("PARTIAL")) return "PARTIAL";
          if (statuses.includes("RUNNING")) return "RUNNING";
          if (statuses.includes("SUCCEEDED")) return "SUCCEEDED";
          if (statuses.includes("QUEUED")) return "QUEUED";
          return "NONE";
        })(),
        candidatePoolReadyCount: this.asNumber(row.candidatePoolSummary?.readyCount) ?? 0,
        activeEnrollmentCount: this.asNumber(row.runtimeSummary?.activeEnrollmentCount) ?? 0,
        sentDispatchCount: this.asNumber(row.runtimeSummary?.sentDispatchJobs) ?? 0,
        failedDispatchCount: this.asNumber(row.runtimeSummary?.failedDispatchJobs) ?? 0,
        candidatePoolRejectedCount: this.asNumber(row.candidatePoolSummary?.rejectedCount) ?? 0,
        candidatePoolSuppressedCount: this.asNumber(row.candidatePoolSummary?.suppressedCount) ?? 0,
        lastPopulationRunTime: row.candidatePoolPopulationRecords[0]?.createdAt ?? null,
        substrateCompleteness: row.substrateSnapshots[0]?.completenessStatus ?? SubstrateCompletenessStatus.INCOMPLETE,
        updatedAt: row.updatedAt
      }))
    };
  }

  listCampaigns(query: { status?: string; q?: string; page?: number }) {
    return this.prisma.client.campaign.findMany({
      where: {
        status: query.status as CampaignStatus | undefined,
        campaignName: query.q
          ? {
              contains: query.q,
              mode: "insensitive"
            }
          : undefined
      },
      orderBy: { createdAt: "desc" },
      skip: query.page && query.page > 1 ? (query.page - 1) * 25 : undefined,
      take: 25
    });
  }

  async createCampaign(dto: UpsertCampaignDto, context: RequestContext) {
    this.assertAdminContext(context);
    if (!dto.name?.trim()) {
      throw new BadRequestException("Campaign name is required");
    }
    if (!dto.laneMode) {
      throw new BadRequestException("laneMode is required");
    }
    const base = await this.resolveDefaults();
    const campaign = await this.prisma.client.campaign.create({
      data: {
        campaignName: dto.name,
        laneMode: dto.laneMode,
        status: CampaignStatus.DRAFT,
        clientId: this.asString(base.clientId) ?? null,
        clientProfileId: this.asString(base.clientProfileId) ?? "",
        playbookId: this.asString(dto.playbookId) ?? (this.asString(base.playbookId) ?? ""),
        offerProfileId: this.asString(dto.offerId) ?? (this.asString(base.offerId) ?? ""),
        sequencePresetId: this.asString(dto.sequencePresetId) ?? (this.asString(base.sequencePresetId) ?? ""),
        sendingIdentityId: dto.sendingIdentityId,
        geographicCoverageId: dto.geographicCoverageId,
        icpSummary: "Phase 2 draft",
        handoffType: "STANDARD"
      }
    });
    const campaignIdResolved = this.asString(campaign.id) ?? "";

    if (dto.dispatchSchedule) {
      await this.upsertDispatchSchedule(campaignIdResolved, dto.dispatchSchedule, context);
    }
    if (dto.templateAssignments?.length) {
      await this.replaceTemplateAssignments(campaignIdResolved, dto.templateAssignments, context);
    }

    await this.recomputeSubstrateSnapshot(campaignIdResolved, context);
    await this.replenishmentProfileService.ensureForCampaign(campaignIdResolved);
    return this.getCampaignDetail(campaignIdResolved);
  }

  async getCampaignDetail(id: string) {
    const row = await this.prisma.client.campaign.findUnique({
      where: { id },
      include: {
        playbook: true,
        offerProfile: true,
        sequencePreset: true,
        sequence: { include: { steps: true } },
        geographicCoverage: { include: { rules: true } },
        sendingIdentity: true,
        dispatchSchedule: true,
        templateAssignments: true,
        substrateSnapshots: { orderBy: { computedAt: "desc" }, take: 1 }
      }
    });
    if (!row) throw new NotFoundException("Campaign not found");
    return row;
  }

  async updateCampaign(id: string, dto: Partial<UpsertCampaignDto>, context: RequestContext) {
    this.assertAdminContext(context);
    const existing = await this.getCampaignDetail(id);
    await this.prisma.client.campaign.update({
      where: { id },
      data: {
        campaignName: dto.name ?? undefined,
        laneMode: dto.laneMode ?? undefined,
        playbookId: dto.playbookId ?? undefined,
        offerProfileId: dto.offerId ?? undefined,
        sequencePresetId: dto.sequencePresetId ?? undefined,
        geographicCoverageId: dto.geographicCoverageId ?? undefined,
        sendingIdentityId: dto.sendingIdentityId ?? undefined
      }
    });

    if (dto.sequencePresetId && dto.sequencePresetId !== this.asString(existing.sequencePresetId)) {
      await this.resolveSequence(id, dto.sequencePresetId, context);
    }
    if (dto.dispatchSchedule) {
      await this.upsertDispatchSchedule(id, dto.dispatchSchedule, context);
    }
    if (dto.templateAssignments) {
      await this.replaceTemplateAssignments(id, dto.templateAssignments, context);
    }

    await this.recomputeSubstrateSnapshot(id, context);
    await this.replenishmentProfileService.ensureForCampaign(id);
    return this.getCampaignDetail(id);
  }

  async updateDispatchSchedule(id: string, schedule: NonNullable<UpsertCampaignDto["dispatchSchedule"]>, context: RequestContext) {
    this.assertAdminContext(context);
    await this.getCampaignDetail(id);
    await this.upsertDispatchSchedule(id, schedule, context);
    await this.replenishmentProfileService.ensureForCampaign(id);
    await this.recomputeSubstrateSnapshot(id, context);
    return this.getCampaignDetail(id);
  }

  async resolveSequence(id: string, sequencePresetId: string, context: RequestContext) {
    this.assertAdminContext(context);
    const preset = await this.prisma.client.sequencePreset.findUnique({
      where: { id: sequencePresetId },
      include: { steps: { orderBy: { stepNumber: "asc" } } }
    });
    if (!preset) throw new NotFoundException("Sequence preset not found");
    if (preset.status === "ARCHIVED") {
      throw new BadRequestException("Sequence preset must be active");
    }

    const activeSteps = preset.steps
      .filter((step) => this.asBoolean(step.isActive) === true)
      .sort((a, b) => (this.asNumber(a.stepNumber) ?? 0) - (this.asNumber(b.stepNumber) ?? 0));
    if (activeSteps.length === 0) {
      throw new BadRequestException("Sequence preset has no active steps");
    }

    const sequence = await this.prisma.client.$transaction(async (tx) => {
      await tx.sequence.deleteMany({ where: { campaignId: id } });
      const created = await tx.sequence.create({
        data: {
          campaignId: id,
          sourceSequencePresetId: sequencePresetId,
          name: this.asString(preset.name) ?? "Untitled Sequence",
          steps: {
            create: activeSteps.map((step) => ({
              stepNumber: this.asNumber(step.stepNumber) ?? 1,
              name: this.asString(step.name) ?? "Step",
              waitDaysAfterPrevious: this.asNumber(step.waitDaysAfterPrevious) ?? 0,
              isActive: this.asBoolean(step.isActive) ?? true
            }))
          }
        },
        include: { steps: { orderBy: { stepNumber: "asc" } } }
      });
      await tx.campaign.update({ where: { id }, data: { sequencePresetId, sequenceId: this.asString(created.id) ?? null } });
      return created;
    });

    if (this.asString(sequence.campaignId) !== id || this.asString(sequence.sourceSequencePresetId) !== sequencePresetId) {
      throw new BadRequestException("Resolved sequence linkage is inconsistent");
    }

    await this.recomputeSubstrateSnapshot(id, context);
    return sequence;
  }

  async replaceTemplateAssignments(
    id: string,
    assignments: NonNullable<UpsertCampaignDto["templateAssignments"]>,
    context: RequestContext
  ) {
    this.assertAdminContext(context);
    const campaign = await this.getCampaignDetail(id);
    const validStepIds = new Set((campaign.sequence?.steps ?? []).map((step) => step.id));
    for (const assignment of assignments) {
      if (assignment.sequenceStepId && !validStepIds.has(assignment.sequenceStepId)) {
        throw new NotFoundException("Template assignment step does not belong to campaign sequence");
      }
    }
    await this.prisma.client.$transaction(async (tx) => {
      await tx.campaignTemplateAssignment.deleteMany({ where: { campaignId: id } });
      if (assignments.length > 0) {
        await tx.campaignTemplateAssignment.createMany({
          data: assignments.map((assignment) => ({
            campaignId: id,
            templateId: assignment.templateId,
            sequenceStepId: assignment.sequenceStepId,
            orderIndex: assignment.orderIndex
          }))
        });
      }
    });
    await this.recomputeSubstrateSnapshot(id, context);
    return this.prisma.client.campaignTemplateAssignment.findMany({ where: { campaignId: id }, orderBy: { orderIndex: "asc" } });
  }

  async getSubstrateSnapshot(id: string) {
    await this.getCampaignDetail(id);
    const snapshot = await this.prisma.client.campaignSubstrateSnapshot.findFirst({
      where: { campaignId: id },
      orderBy: { computedAt: "desc" }
    });
    if (!snapshot) throw new NotFoundException("Substrate snapshot not found");
    return snapshot;
  }

  async recomputeSubstrateSnapshot(id: string, context: RequestContext) {
    this.assertAdminContext(context);
    const campaign = await this.getCampaignDetail(id);
    const details: string[] = [];
    if (!(this.asString(campaign.campaignName)?.trim())) details.push("campaignName");
    if (!campaign.laneMode) details.push("laneMode");
    if (!campaign.playbookId) details.push("playbook");
    if (!campaign.offerProfileId) details.push("offer");
    if (!campaign.sequencePresetId) details.push("sequencePreset");
    if (!campaign.sequenceId) details.push("sequenceResolved");
    if (!campaign.geographicCoverageId) details.push("geographicCoverage");
    if (!campaign.dispatchSchedule) details.push("dispatchSchedule");

    const hasActiveVerifiedIdentity =
      Boolean(campaign.sendingIdentityId) &&
      this.asString(campaign.sendingIdentity?.status) === SendingIdentityStatus.ACTIVE &&
      (this.asNumber(campaign.sendingIdentity?.dailySafeSendCap) ?? 0) > 0;
    if (!hasActiveVerifiedIdentity) details.push("sendingIdentity");

    const activeTemplateAssignments = campaign.templateAssignments.filter((item) => Boolean(item.templateId));
    if (activeTemplateAssignments.length === 0) details.push("templateAssignment");

    const completenessStatus = details.length === 0 ? SubstrateCompletenessStatus.COMPLETE : SubstrateCompletenessStatus.INCOMPLETE;

    const snapshot = await this.prisma.client.campaignSubstrateSnapshot.create({
      data: {
        campaignId: id,
        playbookPresent: Boolean(campaign.playbookId),
        offerPresent: Boolean(campaign.offerProfileId),
        sequencePresetPresent: Boolean(campaign.sequencePresetId),
        sequenceResolved: Boolean(campaign.sequenceId),
        templatesPresent: activeTemplateAssignments.length > 0,
        geographicCoveragePresent: Boolean(campaign.geographicCoverageId),
        sendingIdentityPresent: hasActiveVerifiedIdentity,
        dispatchSchedulePresent: Boolean(campaign.dispatchSchedule),
        laneModePresent: Boolean(campaign.laneMode),
        completenessStatus,
        detailsJson: { missingKeys: details }
      }
    });

    await this.prisma.client.campaign.update({
      where: { id },
      data: { status: completenessStatus === SubstrateCompletenessStatus.COMPLETE ? CampaignStatus.APPROVED : CampaignStatus.DRAFT }
    });

    return snapshot;
  }

  private async upsertDispatchSchedule(
    id: string,
    schedule: NonNullable<UpsertCampaignDto["dispatchSchedule"]>,
    context: RequestContext
  ) {
    this.assertAdminContext(context);
    const uniqueDays = [...new Set(schedule.dispatchDays)];
    const activeDispatchDaysCount = uniqueDays.length;
    const weeklyRequiredCandidates = schedule.dailyDispatchTarget * activeDispatchDaysCount;
    const targetPoolSize = Math.round(weeklyRequiredCandidates * 1.2);

    await this.prisma.client.campaignDispatchSchedule.upsert({
      where: { campaignId: id },
      create: {
        campaignId: id,
        timezone: schedule.timezone,
        dispatchDaysJson: uniqueDays,
        dailyDispatchTarget: schedule.dailyDispatchTarget,
        sendWindowStart: schedule.sendWindowStart,
        sendWindowEnd: schedule.sendWindowEnd,
        activeDispatchDaysCount,
        weeklyRequiredCandidates,
        targetPoolSize
      },
      update: {
        timezone: schedule.timezone,
        dispatchDaysJson: uniqueDays,
        dailyDispatchTarget: schedule.dailyDispatchTarget,
        sendWindowStart: schedule.sendWindowStart,
        sendWindowEnd: schedule.sendWindowEnd,
        activeDispatchDaysCount,
        weeklyRequiredCandidates,
        targetPoolSize
      }
    });
  }

  private assertAdminContext(context: RequestContext | undefined): asserts context is RequestContext {
    if (!context || context.role !== "ADMIN" || !context.userId || !context.sessionId) {
      throw new NotFoundException("Admin context is required");
    }
  }

  private async resolveDefaults() {
    const [client, profile, playbook, offer, sequencePreset] = await Promise.all([
      this.prisma.client.client.findFirst({ orderBy: { createdAt: "asc" } }),
      this.prisma.client.clientProfile.findFirst({ orderBy: { createdAt: "asc" } }),
      this.prisma.client.industryPlaybook.findFirst({ orderBy: { createdAt: "asc" } }),
      this.prisma.client.offerProfile.findFirst({ orderBy: { createdAt: "asc" } }),
      this.prisma.client.sequencePreset.findFirst({ orderBy: { createdAt: "asc" } })
    ]);
    if (!client || !profile || !playbook || !offer || !sequencePreset) {
      throw new NotFoundException("Missing baseline records to create campaign draft");
    }
    return {
      clientId: this.asString(client.id),
      clientProfileId: this.asString(profile.id),
      playbookId: this.asString(playbook.id),
      offerId: this.asString(offer.id),
      sequencePresetId: this.asString(sequencePreset.id)
    };
  }
}

