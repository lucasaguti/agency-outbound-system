import { Injectable, NotFoundException } from "@nestjs/common";
import { PlaybookStatus, Prisma, prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreatePlaybookDto } from "./dto/create-playbook.dto";

@Injectable()
export class PlaybooksService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listPlaybooks() {
    return prisma.industryPlaybook.findMany({
      orderBy: [{ createdAt: "desc" }],
      include: {
        templates: true,
        sequencePresets: true,
        benchmarkProfiles: true
      }
    });
  }

  async getPlaybook(playbookId: string) {
    const playbook = await prisma.industryPlaybook.findUnique({
      where: { id: playbookId },
      include: {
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
