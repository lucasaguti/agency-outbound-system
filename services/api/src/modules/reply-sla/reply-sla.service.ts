import { Injectable, NotFoundException } from "@nestjs/common";
import {
  EventSource,
  PriorityLevel,
  ReplySLARecordStatus,
  ReplySlaStatus,
  prisma
} from "@repo/db";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { NotificationsService } from "../notifications/notifications.service";

@Injectable()
export class ReplySlaService {
  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly notificationsService: NotificationsService
  ) {}

  async getPlaceholder() {
    return {
      module: "reply-sla",
      status: "ok"
    };
  }

  async writePlaceholder(dto: BaseWriteDto, context: TenantRequestContext) {
    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "reply-sla",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("reply-sla", dto.action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload: dto.payload ?? {}
      }
    });

    return {
      module: "reply-sla",
      action: dto.action,
      eventId: event.id
    };
  }

  async startSlaForReply(replyId: string, threadId: string, campaignId: string) {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: { clientProfile: true }
    });

    if (!campaign) {
      throw new NotFoundException("Campaign not found for reply SLA");
    }

    const slaMinutes = campaign.clientProfile.replySlaMinutes;
    const startedAt = new Date();
    const dueAt = new Date(startedAt.getTime() + slaMinutes * 60_000);

    const record = await prisma.replySLARecord.upsert({
      where: { replyId },
      update: {
        slaMinutes,
        startedAt,
        dueAt,
        status: ReplySLARecordStatus.ACTIVE
      },
      create: {
        replyId,
        threadId,
        campaignId,
        slaMinutes,
        startedAt,
        dueAt,
        status: ReplySLARecordStatus.ACTIVE
      }
    });

    await prisma.thread.update({
      where: { id: threadId },
      data: {
        replySlaStatus: ReplySlaStatus.UNDER_SLA
      }
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "reply_sla",
      entityId: record.id,
      eventType: "reply-sla.reply_sla_started",
      eventSource: EventSource.SYSTEM_RULE,
      normalizedPayload: {
        replyId,
        threadId,
        campaignId,
        slaMinutes,
        dueAt: dueAt.toISOString()
      }
    });

    return record;
  }

  async listQueue(context: TenantRequestContext) {
    const records = await prisma.replySLARecord.findMany({
      where: {
        status: ReplySLARecordStatus.ACTIVE,
        ...(context.principalType === "client" && context.clientId
          ? { thread: { clientId: context.clientId } }
          : {})
      },
      include: {
        reply: true,
        thread: true,
        campaign: true
      },
      orderBy: [{ dueAt: "asc" }]
    });

    const priorityRank: Record<PriorityLevel, number> = {
      URGENT: 0,
      HIGH: 1,
      NORMAL: 2
    };

    return records
      .map((record) => {
        const now = Date.now();
        const msRemaining = record.dueAt.getTime() - now;
        return {
          ...record,
          msRemaining,
          priorityLevel: record.reply.priorityLevel
        };
      })
      .sort((a, b) => {
        const byPriority =
          priorityRank[(a.priorityLevel ?? PriorityLevel.NORMAL) as PriorityLevel] -
          priorityRank[(b.priorityLevel ?? PriorityLevel.NORMAL) as PriorityLevel];
        if (byPriority !== 0) return byPriority;
        return a.dueAt.getTime() - b.dueAt.getTime();
      });
  }

  async refreshBreachStates() {
    const now = new Date();
    const nearingWindow = new Date(now.getTime() + 15 * 60_000);

    const nearing = await prisma.replySLARecord.findMany({
      where: {
        status: ReplySLARecordStatus.ACTIVE,
        dueAt: {
          gt: now,
          lte: nearingWindow
        },
        thread: {
          replySlaStatus: ReplySlaStatus.UNDER_SLA
        }
      }
    });

    for (const record of nearing) {
      await prisma.thread.update({
        where: { id: record.threadId },
        data: { replySlaStatus: ReplySlaStatus.NEARING_BREACH }
      });

      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "reply_sla",
        entityId: record.id,
        eventType: "reply-sla.reply_sla_nearing_breach",
        eventSource: EventSource.SYSTEM_RULE,
        normalizedPayload: {
          replyId: record.replyId,
          threadId: record.threadId,
          campaignId: record.campaignId,
          dueAt: record.dueAt.toISOString(),
          alertedAt: now.toISOString()
        }
      });

      await this.notificationsService.notifyReplySlaNearingBreach({
        replyId: record.replyId,
        threadId: record.threadId,
        campaignId: record.campaignId,
        dueAt: record.dueAt.toISOString()
      });
    }

    const overdue = await prisma.replySLARecord.findMany({
      where: {
        status: ReplySLARecordStatus.ACTIVE,
        dueAt: { lt: now }
      }
    });

    for (const record of overdue) {
      await prisma.replySLARecord.update({
        where: { id: record.id },
        data: {
          status: ReplySLARecordStatus.BREACHED
        }
      });

      await prisma.thread.update({
        where: { id: record.threadId },
        data: { replySlaStatus: ReplySlaStatus.BREACHED }
      });

      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "reply_sla",
        entityId: record.id,
        eventType: "reply-sla.reply_sla_breached",
        eventSource: EventSource.SYSTEM_RULE,
        normalizedPayload: {
          replyId: record.replyId,
          threadId: record.threadId,
          campaignId: record.campaignId,
          dueAt: record.dueAt.toISOString(),
          breachedAt: now.toISOString()
        }
      });

      await this.notificationsService.notifyReplySlaBreached({
        replyId: record.replyId,
        threadId: record.threadId,
        campaignId: record.campaignId,
        dueAt: record.dueAt.toISOString(),
        breachedAt: now.toISOString()
      });
    }

    return { nearingCount: nearing.length, breachedCount: overdue.length };
  }
}
