import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import {
  EventSource,
  HandoffQualificationStatus,
  HandoffStatus,
  ThreadStatus,
  prisma
} from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { EventLedgerService } from "../event-ledger/event-ledger.service";

interface CreateHandoffInput {
  threadId: string;
  handoffType: string;
  sourceReplyId?: string;
  notes?: string;
  qualificationStatus?: HandoffQualificationStatus;
  clientVisibleFlag?: boolean;
}

interface UpdateHandoffInput {
  status?: HandoffStatus;
  qualificationStatus?: HandoffQualificationStatus;
  scheduledAt?: string;
  heldAt?: string;
  disqualificationReason?: string;
  notes?: string;
  clientVisibleFlag?: boolean;
}

interface QualificationOverrideInput {
  handoffId: string;
  qualificationStatus: HandoffQualificationStatus;
  notes?: string;
}

@Injectable()
export class HandoffsService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listForThread(threadId: string, context: TenantRequestContext) {
    const thread = await prisma.thread.findUnique({
      where: { id: threadId },
      select: { id: true, clientId: true }
    });
    if (!thread) {
      throw new NotFoundException("Thread not found");
    }
    this.assertThreadAccess(thread.clientId, context);

    return prisma.handoff.findMany({
      where: { threadId },
      orderBy: [{ updatedAt: "desc" }]
    });
  }

  async createHandoff(input: CreateHandoffInput, context: TenantRequestContext) {
    const thread = await prisma.thread.findUnique({
      where: { id: input.threadId },
      select: {
        id: true,
        clientId: true,
        campaignId: true,
        accountId: true,
        contactId: true
      }
    });
    if (!thread) {
      throw new NotFoundException("Thread not found");
    }

    if (!thread.clientId) {
      throw new BadRequestException("handoff_requires_client_scoped_thread");
    }

    const handoff = await prisma.handoff.create({
      data: {
        threadId: thread.id,
        clientId: thread.clientId,
        campaignId: thread.campaignId,
        accountId: thread.accountId,
        contactId: thread.contactId,
        sourceReplyId: input.sourceReplyId,
        handoffType: input.handoffType,
        status: HandoffStatus.PROPOSED,
        qualificationStatus: input.qualificationStatus ?? HandoffQualificationStatus.PENDING_REVIEW,
        notes: input.notes,
        clientVisibleFlag: input.clientVisibleFlag ?? true,
        updatedBy: context.operatorUserId ?? context.principalId
      }
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "handoff",
      entityId: handoff.id,
      eventType: "handoffs.handoff_created",
      eventSource: EventSource.OPERATOR_ACTION,
      normalizedPayload: {
        threadId: handoff.threadId,
        campaignId: handoff.campaignId,
        status: handoff.status,
        qualificationStatus: handoff.qualificationStatus,
        clientVisibleFlag: handoff.clientVisibleFlag,
        context
      }
    });

    return handoff;
  }

  async updateHandoff(handoffId: string, input: UpdateHandoffInput, context: TenantRequestContext) {
    const existing = await prisma.handoff.findUnique({
      where: { id: handoffId }
    });
    if (!existing) {
      throw new NotFoundException("Handoff not found");
    }

    const nextStatus = input.status ?? existing.status;
    const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : undefined;
    const heldAt = input.heldAt ? new Date(input.heldAt) : undefined;

    const updated = await prisma.handoff.update({
      where: { id: handoffId },
      data: {
        status: nextStatus,
        qualificationStatus: input.qualificationStatus,
        scheduledAt,
        heldAt,
        disqualificationReason: input.disqualificationReason,
        notes: input.notes,
        clientVisibleFlag: input.clientVisibleFlag,
        updatedBy: context.operatorUserId ?? context.principalId
      }
    });

    if (input.status === HandoffStatus.SCHEDULED) {
      await prisma.thread.update({
        where: { id: existing.threadId },
        data: { threadStatus: ThreadStatus.HANDOFF_SCHEDULED }
      });
    }

    if (input.status === HandoffStatus.HELD) {
      await prisma.thread.update({
        where: { id: existing.threadId },
        data: { threadStatus: ThreadStatus.HANDOFF_HELD }
      });
    }

    if (input.status === HandoffStatus.DISQUALIFIED) {
      await prisma.thread.update({
        where: { id: existing.threadId },
        data: { threadStatus: ThreadStatus.CLOSED_LOST }
      });
    }

    if (input.status) {
      const mappedEventType = this.statusEventType(input.status);
      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "handoff",
        entityId: updated.id,
        eventType: mappedEventType,
        eventSource: EventSource.OPERATOR_ACTION,
        normalizedPayload: {
          previousStatus: existing.status,
          nextStatus: updated.status,
          qualificationStatus: updated.qualificationStatus,
          clientVisibleFlag: updated.clientVisibleFlag,
          context
        }
      });
    }

    return updated;
  }

  async qualificationOverride(input: QualificationOverrideInput, context: TenantRequestContext) {
    const handoff = await prisma.handoff.findUnique({ where: { id: input.handoffId } });
    if (!handoff) {
      throw new NotFoundException("Handoff not found");
    }

    const updated = await prisma.handoff.update({
      where: { id: input.handoffId },
      data: {
        qualificationStatus: input.qualificationStatus,
        notes: input.notes ?? handoff.notes,
        updatedBy: context.operatorUserId ?? context.principalId
      }
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "handoff",
      entityId: updated.id,
      eventType: "handoffs.handoff_qualification_overridden",
      eventSource: EventSource.OPERATOR_ACTION,
      normalizedPayload: {
        previousQualificationStatus: handoff.qualificationStatus,
        nextQualificationStatus: updated.qualificationStatus,
        context
      }
    });

    return updated;
  }

  private statusEventType(status: HandoffStatus): string {
    if (status === HandoffStatus.SCHEDULED) return "handoffs.handoff_scheduled";
    if (status === HandoffStatus.HELD) return "handoffs.handoff_held";
    if (status === HandoffStatus.DISQUALIFIED) return "handoffs.handoff_disqualified";
    if (status === HandoffStatus.NO_SHOW) return "handoffs.handoff_no_show";
    if (status === HandoffStatus.CANCELED) return "handoffs.handoff_canceled";
    if (status === HandoffStatus.CLOSED_NO_ACTION) return "handoffs.handoff_closed_no_action";
    return "handoffs.handoff_updated";
  }

  private assertThreadAccess(threadClientId: string | null, context: TenantRequestContext) {
    if (context.principalType === "client" && context.clientId && context.clientId !== threadClientId) {
      throw new ForbiddenException("Cross-tenant thread access is forbidden");
    }
  }
}
