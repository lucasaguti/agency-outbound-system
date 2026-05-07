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
import type { TenantRequestContext } from "@common/types/request-context.type";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import type { InboundParsePayload } from "../integrations/sendgrid/inbound-parse/inbound-parse.types";
import { NotificationsService } from "../notifications/notifications.service";
import { ReplySlaService } from "../reply-sla/reply-sla.service";

@Injectable()
export class RepliesService {
  private asString(value: unknown): string | undefined {
    return typeof value === "string" ? value : undefined;
  }

  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly replySlaService: ReplySlaService,
    private readonly notificationsService: NotificationsService
  ) {}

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
    const threadId = this.asString(thread.id);
    const campaignId = this.asString(thread.campaignId);
    const contactId = this.asString(thread.contactId);
    if (!threadId || !campaignId || !contactId) {
      throw new NotFoundException("Thread identity is invalid");
    }

    const now = new Date();
    const classification = this.classifyReply(payload.subject ?? "", payload.text ?? payload.html ?? "");
    const requiresHumanTakeover = classification !== ReplyClassification.OUT_OF_OFFICE;

    const inboundMessage = await prisma.message.create({
      data: {
        threadId,
        direction: MessageDirection.INBOUND,
        messageType: MessageType.REPLY,
        subject: payload.subject ?? "(no subject)",
        bodyRendered: payload.text ?? payload.html ?? "",
        status: MessageStatus.DELIVERED,
        providerMessageId: payload.providerMessageId,
        sendingIdentityId: this.asString(thread.messages?.[0]?.sendingIdentityId) ?? null,
        timestamp: now
      }
    });
    const inboundMessageId = this.asString(inboundMessage.id);
    if (!inboundMessageId) {
      throw new NotFoundException("Inbound message id missing");
    }

    const reply = await prisma.reply.create({
      data: {
        threadId,
        messageId: inboundMessageId,
        replyClassification: classification,
        classificationSource: ClassificationSource.AUTOMATIC,
        requiresHumanTakeover,
        takeoverStatus: requiresHumanTakeover ? TakeoverStatus.PENDING : TakeoverStatus.COMPLETED,
        timestamp: now,
        priorityLevel: this.classificationPriority(classification)
      }
    });
    const replyId = this.asString(reply.id);
    if (!replyId) {
      throw new NotFoundException("Reply id missing");
    }

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "reply",
      entityId: replyId,
      eventType: "replies.inbound_reply_received",
      eventSource: EventSource.SENDGRID_INBOUND_PARSE,
      normalizedPayload: {
        threadId,
        messageId: inboundMessageId,
        classification
      }
    });

    await this.notificationsService.notifyInboundReplyReceived({
      replyId,
      threadId,
      campaignId,
      classification
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "reply",
      entityId: replyId,
      eventType: "replies.reply_classified",
      eventSource: EventSource.SYSTEM_RULE,
      normalizedPayload: {
        classification,
        source: ClassificationSource.AUTOMATIC
      }
    });

    if (requiresHumanTakeover) {
      await prisma.thread.update({
        where: { id: threadId },
        data: {
          ownershipType: ThreadOwnershipType.OPERATOR,
          threadStatus: ThreadStatus.PAUSED_FOR_REVIEW,
          lastActivityAt: now
        }
      });

      const stopped = await prisma.sequenceEnrollment.updateMany({
        where: {
          contactId,
          campaignId,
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
          entityId: contactId,
          eventType: "sequence-enrollments.sequence_stopped_on_reply",
          eventSource: EventSource.SYSTEM_RULE,
          normalizedPayload: {
            campaignId,
            contactId,
            stoppedCount: stopped.count
          }
        });
      }

      await this.replySlaService.startSlaForReply(replyId, threadId, campaignId);
    } else {
      await prisma.thread.update({
        where: { id: threadId },
        data: {
          lastActivityAt: now,
          ownershipType: ThreadOwnershipType.SYSTEM,
          threadStatus: ThreadStatus.AUTOMATED_ACTIVE
        }
      });
    }

    return {
      threadId,
      messageId: inboundMessageId,
      replyId,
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
    const updatedReplyId = this.asString(reply.id);
    if (!updatedReplyId) {
      throw new NotFoundException("Reply id missing");
    }

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "reply",
      entityId: updatedReplyId,
      eventType: "replies.reply_classified",
      eventSource: EventSource.OPERATOR_ACTION,
      normalizedPayload: {
        classification,
        source: ClassificationSource.MANUAL,
        context
      }
    });

    if (requiresHumanTakeover && !existing.replySlaRecord) {
      const existingThreadId = this.asString(existing.threadId);
      const existingCampaignId = this.asString(existing.thread.campaignId);
      if (existingThreadId && existingCampaignId) {
        await this.replySlaService.startSlaForReply(updatedReplyId, existingThreadId, existingCampaignId);
      }
    }

    if (!requiresHumanTakeover && existing.replySlaRecord) {
      const replySlaRecordId = this.asString(existing.replySlaRecord.id);
      if (!replySlaRecordId) return reply;
      await prisma.replySLARecord.update({
        where: { id: replySlaRecordId },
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

    const clientId = this.asString(sendingIdentity.clientId);
    if (!clientId) {
      return null;
    }

    const contact = await prisma.contact.findFirst({
      where: {
        clientId,
        email: input.senderEmail
      }
    });

    if (!contact) {
      return null;
    }

    const contactId = this.asString(contact.id);
    if (!contactId) {
      return null;
    }

    return prisma.thread.findFirst({
      where: {
        clientId,
        contactId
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
