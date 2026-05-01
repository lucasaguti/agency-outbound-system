import { Injectable, NotFoundException } from "@nestjs/common";
import { CampaignStatus, SubstrateCompletenessStatus } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { UpsertCampaignDto } from "../dto/campaign.dto";

@Injectable()
export class CampaignSubstrateCampaignService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard() {
    const [totalCampaigns, draftCampaigns, readyCampaigns, sendingIdentities, rows] = await Promise.all([
      this.prisma.client.campaign.count(),
      this.prisma.client.campaign.count({ where: { status: CampaignStatus.DRAFT } }),
      this.prisma.client.campaign.count({ where: { status: CampaignStatus.APPROVED } }),
      this.prisma.client.sendingIdentity.groupBy({ by: ["status"], _count: { _all: true } }),
      this.prisma.client.campaign.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          substrateSnapshots: { orderBy: { computedAt: "desc" }, take: 1 }
        },
        take: 50
      })
    ]);

    return {
      totalCampaigns,
      draftCampaigns,
      readyCampaigns,
      sendingIdentitySummary: sendingIdentities,
      rows: rows.map((row) => ({
        id: row.id,
        campaignName: row.campaignName,
        status: row.status,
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

  async createCampaign(dto: UpsertCampaignDto) {
    const base = await this.resolveDefaults();
    const campaign = await this.prisma.client.campaign.create({
      data: {
        campaignName: dto.name,
        laneMode: dto.laneMode,
        status: CampaignStatus.DRAFT,
        clientId: base.clientId,
        clientProfileId: base.clientProfileId,
        playbookId: dto.playbookId ?? base.playbookId,
        offerProfileId: dto.offerId ?? base.offerId,
        sequencePresetId: dto.sequencePresetId ?? base.sequencePresetId,
        sendingIdentityId: dto.sendingIdentityId,
        geographicCoverageId: dto.geographicCoverageId,
        icpSummary: "Phase 2 draft",
        handoffType: "STANDARD"
      }
    });

    if (dto.dispatchSchedule) {
      await this.upsertDispatchSchedule(campaign.id, dto.dispatchSchedule);
    }
    if (dto.templateAssignments?.length) {
      await this.replaceTemplateAssignments(campaign.id, dto.templateAssignments);
    }

    await this.recomputeSubstrateSnapshot(campaign.id);
    return this.getCampaignDetail(campaign.id);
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

  async updateCampaign(id: string, dto: Partial<UpsertCampaignDto>) {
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

    if (dto.sequencePresetId && dto.sequencePresetId !== existing.sequencePresetId) {
      await this.resolveSequence(id, dto.sequencePresetId);
    }
    if (dto.dispatchSchedule) {
      await this.upsertDispatchSchedule(id, dto.dispatchSchedule);
    }
    if (dto.templateAssignments) {
      await this.replaceTemplateAssignments(id, dto.templateAssignments);
    }

    await this.recomputeSubstrateSnapshot(id);
    return this.getCampaignDetail(id);
  }

  async updateDispatchSchedule(id: string, schedule: NonNullable<UpsertCampaignDto["dispatchSchedule"]>) {
    await this.getCampaignDetail(id);
    await this.upsertDispatchSchedule(id, schedule);
    await this.recomputeSubstrateSnapshot(id);
    return this.getCampaignDetail(id);
  }

  async resolveSequence(id: string, sequencePresetId: string) {
    const preset = await this.prisma.client.sequencePreset.findUnique({
      where: { id: sequencePresetId },
      include: { steps: { orderBy: { stepNumber: "asc" } } }
    });
    if (!preset) throw new NotFoundException("Sequence preset not found");

    await this.prisma.client.sequence.deleteMany({ where: { campaignId: id } });
    const sequence = await this.prisma.client.sequence.create({
      data: {
        campaignId: id,
        sourceSequencePresetId: sequencePresetId,
        name: preset.name,
        steps: {
          create: preset.steps.map((step) => ({
            stepNumber: step.stepNumber,
            name: step.name,
            waitDaysAfterPrevious: step.waitDaysAfterPrevious,
            isActive: step.isActive
          }))
        }
      },
      include: { steps: true }
    });

    await this.recomputeSubstrateSnapshot(id);
    return sequence;
  }

  async replaceTemplateAssignments(id: string, assignments: NonNullable<UpsertCampaignDto["templateAssignments"]>) {
    await this.prisma.client.campaignTemplateAssignment.deleteMany({ where: { campaignId: id } });
    if (assignments.length > 0) {
      await this.prisma.client.campaignTemplateAssignment.createMany({
        data: assignments.map((assignment) => ({
          campaignId: id,
          templateId: assignment.templateId,
          sequenceStepId: assignment.sequenceStepId,
          orderIndex: assignment.orderIndex
        }))
      });
    }
    await this.recomputeSubstrateSnapshot(id);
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

  async recomputeSubstrateSnapshot(id: string) {
    const campaign = await this.getCampaignDetail(id);
    const details: string[] = [];
    if (!campaign.playbookId) details.push("playbookId");
    if (!campaign.offerProfileId) details.push("offerId");
    if (!campaign.sequencePresetId) details.push("sequencePresetId");
    if (!campaign.sequenceId) details.push("sequence");
    if (!campaign.geographicCoverageId) details.push("geographicCoverageId");
    if (!campaign.sendingIdentityId) details.push("sendingIdentityId");
    if (!campaign.dispatchSchedule) details.push("dispatchSchedule");
    if (campaign.templateAssignments.length === 0) details.push("templateAssignments");

    const completenessStatus = details.length === 0 ? SubstrateCompletenessStatus.COMPLETE : SubstrateCompletenessStatus.INCOMPLETE;

    const snapshot = await this.prisma.client.campaignSubstrateSnapshot.create({
      data: {
        campaignId: id,
        playbookPresent: Boolean(campaign.playbookId),
        offerPresent: Boolean(campaign.offerProfileId),
        sequencePresetPresent: Boolean(campaign.sequencePresetId),
        sequenceResolved: Boolean(campaign.sequenceId),
        templatesPresent: campaign.templateAssignments.length > 0,
        geographicCoveragePresent: Boolean(campaign.geographicCoverageId),
        sendingIdentityPresent: Boolean(campaign.sendingIdentityId),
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

  private async upsertDispatchSchedule(id: string, schedule: NonNullable<UpsertCampaignDto["dispatchSchedule"]>) {
    const activeDispatchDaysCount = schedule.dispatchDays.length;
    const weeklyRequiredCandidates = schedule.dailyDispatchTarget * activeDispatchDaysCount;
    const targetPoolSize = weeklyRequiredCandidates * 2;

    await this.prisma.client.campaignDispatchSchedule.upsert({
      where: { campaignId: id },
      create: {
        campaignId: id,
        timezone: schedule.timezone,
        dispatchDaysJson: schedule.dispatchDays,
        dailyDispatchTarget: schedule.dailyDispatchTarget,
        sendWindowStart: schedule.sendWindowStart,
        sendWindowEnd: schedule.sendWindowEnd,
        activeDispatchDaysCount,
        weeklyRequiredCandidates,
        targetPoolSize
      },
      update: {
        timezone: schedule.timezone,
        dispatchDaysJson: schedule.dispatchDays,
        dailyDispatchTarget: schedule.dailyDispatchTarget,
        sendWindowStart: schedule.sendWindowStart,
        sendWindowEnd: schedule.sendWindowEnd,
        activeDispatchDaysCount,
        weeklyRequiredCandidates,
        targetPoolSize
      }
    });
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
      clientId: client.id,
      clientProfileId: profile.id,
      playbookId: playbook.id,
      offerId: offer.id,
      sequencePresetId: sequencePreset.id
    };
  }
}

