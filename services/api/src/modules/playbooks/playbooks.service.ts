import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { CampaignStatus, PlaybookStatus, PlaybookVersionStatus, Prisma, prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreatePlaybookDto } from "./dto/create-playbook.dto";
import { CreatePlaybookVersionDto } from "./dto/create-playbook-version.dto";

@Injectable()
export class PlaybooksService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listPlaybooks() {
    return prisma.industryPlaybook.findMany({
      orderBy: [{ createdAt: "desc" }],
      include: {
        versions: {
          orderBy: [{ createdAt: "desc" }],
          select: {
            id: true,
            versionLabel: true,
            status: true,
            createdAt: true
          }
        }
      }
    });
  }

  async getPlaybook(playbookId: string) {
    const playbook = await prisma.industryPlaybook.findUnique({
      where: { id: playbookId },
      include: {
        versions: {
          orderBy: [{ createdAt: "desc" }]
        },
        templates: {
          orderBy: [{ createdAt: "desc" }]
        },
        sequencePresets: {
          orderBy: [{ createdAt: "desc" }]
        },
        benchmarkProfiles: {
          orderBy: [{ createdAt: "desc" }]
        }
      }
    });

    if (!playbook) {
      throw new NotFoundException("Playbook not found");
    }

    return playbook;
  }

  async createPlaybook(dto: CreatePlaybookDto, context: TenantRequestContext) {
    const created = await prisma.industryPlaybook.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        industryName: dto.industryName,
        defaultHandoffType: dto.defaultHandoffType,
        description: dto.description,
        status: dto.status ?? PlaybookStatus.DRAFT
      }
    });

    await this.writeConfigEvent({
      entityType: "industry_playbook",
      entityId: created.id,
      eventType: moduleScope("playbooks", "playbook_created"),
      context,
      payload: { slug: created.slug, status: created.status }
    });

    return created;
  }

  async updatePlaybook(
    playbookId: string,
    dto: Partial<CreatePlaybookDto>,
    context: TenantRequestContext
  ) {
    const existing = await prisma.industryPlaybook.findUnique({ where: { id: playbookId } });
    if (!existing) {
      throw new NotFoundException("Playbook not found");
    }

    const updated = await prisma.industryPlaybook.update({
      where: { id: playbookId },
      data: {
        name: dto.name,
        industryName: dto.industryName,
        defaultHandoffType: dto.defaultHandoffType,
        description: dto.description,
        status: dto.status,
        ...(dto.slug && dto.slug !== existing.slug ? { slug: dto.slug } : {})
      }
    });

    await this.writeConfigEvent({
      entityType: "industry_playbook",
      entityId: updated.id,
      eventType: moduleScope("playbooks", "playbook_updated"),
      context,
      payload: { slug: updated.slug, status: updated.status }
    });

    return updated;
  }

  async deletePlaybook(playbookId: string, context: TenantRequestContext) {
    const existing = await prisma.industryPlaybook.findUnique({ where: { id: playbookId } });
    if (!existing) {
      throw new NotFoundException("Playbook not found");
    }

    await prisma.industryPlaybook.delete({ where: { id: playbookId } });

    await this.writeConfigEvent({
      entityType: "industry_playbook",
      entityId: playbookId,
      eventType: moduleScope("playbooks", "playbook_deleted"),
      context,
      payload: { slug: existing.slug }
    });

    return { id: playbookId, deleted: true };
  }

  async listVersions(playbookId: string) {
    return prisma.playbookVersion.findMany({
      where: { playbookId },
      orderBy: [{ createdAt: "desc" }]
    });
  }

  async createVersion(dto: CreatePlaybookVersionDto, context: TenantRequestContext) {
    const playbook = await prisma.industryPlaybook.findUnique({ where: { id: dto.playbookId } });
    if (!playbook) {
      throw new NotFoundException("Playbook not found");
    }

    const created = await prisma.playbookVersion.create({
      data: {
        playbookId: dto.playbookId,
        versionLabel: dto.versionLabel,
        status: PlaybookVersionStatus.DRAFT,
        handoffType: dto.handoffType,
        qualificationRuleset: this.toJsonInput(dto.qualificationRuleset),
        exclusionRuleset: this.toJsonInput(dto.exclusionRuleset),
        sequenceRuleset: this.toJsonInput(dto.sequenceRuleset),
        replyTaxonomy: this.toJsonInput(dto.replyTaxonomy),
        reportingDefaults: this.toJsonInput(dto.reportingDefaults),
        copyQaRuleset: this.toJsonInput(dto.copyQaRuleset),
        offerQaRuleset: this.toJsonInput(dto.offerQaRuleset),
        icpQaRuleset: this.toJsonInput(dto.icpQaRuleset),
        defaultSequencePresetId: dto.defaultSequencePresetId,
        benchmarkProfileId: dto.benchmarkProfileId
      }
    });

    await this.writeConfigEvent({
      entityType: "playbook_version",
      entityId: created.id,
      eventType: moduleScope("playbooks", "version_created"),
      context,
      payload: { playbookId: created.playbookId, versionLabel: created.versionLabel }
    });

    return created;
  }

  async updateVersion(
    versionId: string,
    dto: Partial<CreatePlaybookVersionDto>,
    context: TenantRequestContext
  ) {
    const existing = await prisma.playbookVersion.findUnique({ where: { id: versionId } });
    if (!existing) {
      throw new NotFoundException("Playbook version not found");
    }

    await this.assertVersionMutable(versionId);

    const updated = await prisma.playbookVersion.update({
      where: { id: versionId },
      data: {
        versionLabel: dto.versionLabel,
        handoffType: dto.handoffType,
        qualificationRuleset: this.toJsonInput(dto.qualificationRuleset),
        exclusionRuleset: this.toJsonInput(dto.exclusionRuleset),
        sequenceRuleset: this.toJsonInput(dto.sequenceRuleset),
        replyTaxonomy: this.toJsonInput(dto.replyTaxonomy),
        reportingDefaults: this.toJsonInput(dto.reportingDefaults),
        copyQaRuleset: this.toJsonInput(dto.copyQaRuleset),
        offerQaRuleset: this.toJsonInput(dto.offerQaRuleset),
        icpQaRuleset: this.toJsonInput(dto.icpQaRuleset),
        defaultSequencePresetId: dto.defaultSequencePresetId,
        benchmarkProfileId: dto.benchmarkProfileId
      }
    });

    await this.writeConfigEvent({
      entityType: "playbook_version",
      entityId: updated.id,
      eventType: moduleScope("playbooks", "version_updated"),
      context,
      payload: { status: updated.status, versionLabel: updated.versionLabel }
    });

    return updated;
  }

  async approveVersion(versionId: string, context: TenantRequestContext) {
    const version = await prisma.playbookVersion.findUnique({ where: { id: versionId } });
    if (!version) {
      throw new NotFoundException("Playbook version not found");
    }

    const updated = await prisma.playbookVersion.update({
      where: { id: versionId },
      data: { status: PlaybookVersionStatus.APPROVED }
    });

    await this.writeConfigEvent({
      entityType: "playbook_version",
      entityId: updated.id,
      eventType: moduleScope("playbooks", "version_approved"),
      context,
      payload: { versionLabel: updated.versionLabel }
    });

    return updated;
  }

  async deprecateVersion(versionId: string, context: TenantRequestContext) {
    const version = await prisma.playbookVersion.findUnique({ where: { id: versionId } });
    if (!version) {
      throw new NotFoundException("Playbook version not found");
    }

    const updated = await prisma.playbookVersion.update({
      where: { id: versionId },
      data: { status: PlaybookVersionStatus.DEPRECATED }
    });

    await this.writeConfigEvent({
      entityType: "playbook_version",
      entityId: updated.id,
      eventType: moduleScope("playbooks", "version_deprecated"),
      context,
      payload: { versionLabel: updated.versionLabel }
    });

    return updated;
  }

  private async assertVersionMutable(versionId: string) {
    const activeCampaignCount = await prisma.campaign.count({
      where: {
        playbookVersionId: versionId,
        status: CampaignStatus.ACTIVE
      }
    });

    if (activeCampaignCount > 0) {
      throw new BadRequestException(
        "Playbook version is immutable while referenced by active campaigns"
      );
    }
  }

  private async writeConfigEvent(input: {
    entityType: string;
    entityId: string;
    eventType: string;
    context: TenantRequestContext;
    payload?: Record<string, unknown>;
  }) {
    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: input.entityType,
      entityId: input.entityId,
      eventType: input.eventType,
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context: input.context,
        payload: input.payload ?? {}
      }
    });

    return event;
  }

  private toJsonInput(value: Record<string, unknown> | undefined): Prisma.InputJsonValue | undefined {
    if (value === undefined) {
      return undefined;
    }

    return value as unknown as Prisma.InputJsonValue;
  }
}
