import { Injectable, NotFoundException } from "@nestjs/common";
import {
  ClassificationSource,
  EventSource,
  MessageDirection,
  MessageStatus,
  MessageType,
  PriorityLevel,
  ReplyClassification,
  SequenceEnrollmentStatus,
  TakeoverStatus,
  ThreadOwnershipType,
  ThreadStatus,
  prisma
} from "@repo/db";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import type { InboundParsePayload } from "../integrations/sendgrid/inbound-parse/inbound-parse.types";
import { NotificationsService } from "../notifications/notifications.service";
import { ReplySlaService } from "../reply-sla/reply-sla.service";

@Injectable()
export class RepliesService {
  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly replySlaService: ReplySlaService,
    private readonly notificationsService: NotificationsService
  ) {}

  async getPlaceholder() {
    return {
      module: "replies",
      status: "ok"
    };
  }

  async writePlaceholder(dto: BaseWriteDto, context: TenantRequestContext) {
    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "replies",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("replies", dto.action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload: dto.payload ?? {}
      }
    });

    return {
      module: "replies",
      action: dto.action,
      eventId: event.id
    };
  }

  async processInboundReply(payload: InboundParsePayload) {
    const senderEmail = this.extractEmail(payload.from);
    const recipientEmail = this.extractEmail(payload.to);
    const thread = await this.resolveThread({
      senderEmail,
      recipientEmail,
      inReplyTo: payload.inReplyTo,
      providerMessageId: payload.providerMessageId
    });

    if (!thread) {
      throw new NotFoundException("Unable to associate inbound reply to an existing thread");
    }

    const now = new Date();
    const classification = this.classifyReply(payload.subject ?? "", payload.text ?? payload.html ?? "");
    const requiresHumanTakeover = classification !== ReplyClassification.OUT_OF_OFFICE;

    const inboundMessage = await prisma.message.create({
      data: {
        threadId: thread.id,
        direction: MessageDirection.INBOUND,
        messageType: MessageType.REPLY,
        subject: payload.subject ?? "(no subject)",
        bodyRendered: payload.text ?? payload.html ?? "",
        status: MessageStatus.DELIVERED,
        providerMessageId: payload.providerMessageId,
        sendingIdentityId: thread.messages[0]?.sendingIdentityId,
        timestamp: now
      }
    });

    const reply = await prisma.reply.create({
      data: {
        threadId: thread.id,
        messageId: inboundMessage.id,
        replyClassification: classification,
        classificationSource: ClassificationSource.AUTOMATIC,
        requiresHumanTakeover,
        takeoverStatus: requiresHumanTakeover ? TakeoverStatus.PENDING : TakeoverStatus.COMPLETED,
        timestamp: now,
        priorityLevel: this.classificationPriority(classification)
      }
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "reply",
      entityId: reply.id,
      eventType: "replies.inbound_reply_received",
      eventSource: EventSource.SENDGRID_INBOUND_PARSE,
      normalizedPayload: {
        threadId: thread.id,
        messageId: inboundMessage.id,
        classification
      }
    });

    await this.notificationsService.notifyInboundReplyReceived({
      replyId: reply.id,
      threadId: thread.id,
      campaignId: thread.campaignId,
      classification
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "reply",
      entityId: reply.id,
      eventType: "replies.reply_classified",
      eventSource: EventSource.SYSTEM_RULE,
      normalizedPayload: {
        classification,
        source: ClassificationSource.AUTOMATIC
      }
    });

    if (requiresHumanTakeover) {
      await prisma.thread.update({
        where: { id: thread.id },
        data: {
          ownershipType: ThreadOwnershipType.OPERATOR,
          threadStatus: ThreadStatus.PAUSED_FOR_REVIEW,
          lastActivityAt: now
        }
      });

      const stopped = await prisma.sequenceEnrollment.updateMany({
        where: {
          contactId: thread.contactId,
          campaignId: thread.campaignId,
          status: {
            in: [
              SequenceEnrollmentStatus.QUEUED,
              SequenceEnrollmentStatus.ACTIVE,
              SequenceEnrollmentStatus.PAUSED
            ]
          }
        },
        data: {
          status: SequenceEnrollmentStatus.STOPPED_ON_REPLY
        }
      });

      if (stopped.count > 0) {
        await this.eventLedgerService.writeNormalizedEvent({
          entityType: "sequence_enrollment",
          entityId: thread.contactId,
          eventType: "sequence-enrollments.sequence_stopped_on_reply",
          eventSource: EventSource.SYSTEM_RULE,
          normalizedPayload: {
            campaignId: thread.campaignId,
            contactId: thread.contactId,
            stoppedCount: stopped.count
          }
        });
      }

      await this.replySlaService.startSlaForReply(reply.id, thread.id, thread.campaignId);
    } else {
      await prisma.thread.update({
        where: { id: thread.id },
        data: {
          lastActivityAt: now,
          ownershipType: ThreadOwnershipType.SYSTEM,
          threadStatus: ThreadStatus.AUTOMATED_ACTIVE
        }
      });
    }

    return {
      threadId: thread.id,
      messageId: inboundMessage.id,
      replyId: reply.id,
      classification,
      requiresHumanTakeover
    };
  }

  async manualReclassify(replyId: string, classification: ReplyClassification, context: TenantRequestContext) {
    const existing = await prisma.reply.findUnique({
      where: { id: replyId },
      include: {
        thread: true,
        replySlaRecord: true
      }
    });

    if (!existing) {
      throw new NotFoundException("Reply not found");
    }

    const requiresHumanTakeover = classification !== ReplyClassification.OUT_OF_OFFICE;

    const reply = await prisma.reply.update({
      where: { id: replyId },
      data: {
        replyClassification: classification,
        classificationSource: ClassificationSource.MANUAL,
        requiresHumanTakeover,
        takeoverStatus: requiresHumanTakeover ? TakeoverStatus.PENDING : TakeoverStatus.COMPLETED,
        priorityLevel: this.classificationPriority(classification)
      }
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "reply",
      entityId: reply.id,
      eventType: "replies.reply_classified",
      eventSource: EventSource.OPERATOR_ACTION,
      normalizedPayload: {
        classification,
        source: ClassificationSource.MANUAL,
        context
      }
    });

    if (requiresHumanTakeover && !existing.replySlaRecord) {
      await this.replySlaService.startSlaForReply(reply.id, existing.threadId, existing.thread.campaignId);
    }

    if (!requiresHumanTakeover && existing.replySlaRecord) {
      await prisma.replySLARecord.update({
        where: { id: existing.replySlaRecord.id },
        data: { status: "WAIVED" }
      });
    }

    return reply;
  }

  private classifyReply(subject: string, body: string): ReplyClassification {
    const text = `${subject}\n${body}`.toLowerCase();
    const oooKeywords = [
      "out of office",
      "out-of-office",
      "ooo",
      "away from the office",
      "automatic reply",
      "auto-reply",
      "on vacation"
    ];

    if (oooKeywords.some((keyword) => text.includes(keyword))) {
      return ReplyClassification.OUT_OF_OFFICE;
    }

    return ReplyClassification.AMBIGUOUS;
  }

  private classificationPriority(classification: ReplyClassification): PriorityLevel {
    if (classification === ReplyClassification.POSITIVE || classification === ReplyClassification.OBJECTION) {
      return PriorityLevel.HIGH;
    }
    return PriorityLevel.NORMAL;
  }

  private async resolveThread(input: {
    senderEmail: string;
    recipientEmail: string;
    inReplyTo?: string;
    providerMessageId?: string;
  }) {
    const referencedId = input.inReplyTo?.replace(/[<>]/g, "").trim();
    if (referencedId) {
      const referencedMessage = await prisma.message.findFirst({
        where: {
          OR: [{ providerMessageId: referencedId }, { id: referencedId }]
        },
        include: {
          thread: {
            include: {
              messages: { orderBy: { timestamp: "desc" }, take: 1 }
            }
          }
        }
      });
      if (referencedMessage?.thread) {
        return referencedMessage.thread;
      }
    }

    if (input.providerMessageId) {
      const byProvider = await prisma.message.findUnique({
        where: { providerMessageId: input.providerMessageId },
        include: {
          thread: {
            include: {
              messages: { orderBy: { timestamp: "desc" }, take: 1 }
            }
          }
        }
      });
      if (byProvider?.thread) {
        return byProvider.thread;
      }
    }

    const sendingIdentity = await prisma.sendingIdentity.findFirst({
      where: { fromEmail: input.recipientEmail }
    });
    if (!sendingIdentity) {
      return null;
    }

    const contact = await prisma.contact.findFirst({
      where: {
        clientId: sendingIdentity.clientId,
        email: input.senderEmail
      }
    });

    if (!contact) {
      return null;
    }

    return prisma.thread.findFirst({
      where: {
        clientId: sendingIdentity.clientId,
        contactId: contact.id
      },
      include: {
        messages: { orderBy: { timestamp: "desc" }, take: 1 }
      },
      orderBy: { updatedAt: "desc" }
    });
  }

  private extractEmail(input: string): string {
    const match = input.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    return (match?.[0] ?? input).trim().toLowerCase();
  }
}
