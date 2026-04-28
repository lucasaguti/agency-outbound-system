import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import {
  EventSource,
  MessageDirection,
  MessageStatus,
  MessageType,
  ReplySLARecordStatus,
  SendingIdentityStatus,
  ThreadOwnershipType,
  ThreadStatus,
  prisma
} from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { SendGridService } from "../integrations/sendgrid/sendgrid.service";

export interface ManualSendMessageInput {
  threadId: string;
  subject: string;
  body: string;
  toEmailOverride?: string;
}

@Injectable()
export class MessagesService {
  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly sendGridService: SendGridService
  ) {}

  async manualSend(input: ManualSendMessageInput, context: TenantRequestContext) {
    if (context.principalType !== "operator") {
      throw new ForbiddenException("Only operator principals can send manual replies");
    }

    const thread = await prisma.thread.findUnique({
      where: { id: input.threadId },
      include: {
        contact: {
          select: { id: true, email: true, firstName: true, lastName: true }
        },
        client: {
          select: { id: true, displayName: true }
        },
        campaign: {
          select: { id: true, campaignName: true }
        }
      }
    });

    if (!thread) {
      throw new NotFoundException("Thread not found");
    }

    const sequenceEnrollment = await prisma.sequenceEnrollment.findFirst({
      where: {
        campaignId: thread.campaignId,
        contactId: thread.contactId
      },
      orderBy: { updatedAt: "desc" }
    });

    const enrollmentSendingIdentityId = sequenceEnrollment?.sendingIdentityId;
    const enrollmentIdentity = enrollmentSendingIdentityId
      ? await prisma.sendingIdentity.findFirst({
          where: {
            id: enrollmentSendingIdentityId,
            ...(thread.clientId ? { clientId: thread.clientId } : {})
          }
        })
      : null;

    const campaignDefaultIdentity = thread.clientId
      ? await prisma.sendingIdentity.findFirst({
          where: {
            clientId: thread.clientId,
            status: SendingIdentityStatus.ACTIVE
          },
          orderBy: { updatedAt: "desc" }
        })
      : null;

    const eligibleManualIdentity = (identity: {
      status?: string | null;
      providerType?: string | null;
      providerAuthStatus?: string | null;
    } | null): boolean => {
      if (!identity) return false;
      if (identity.status !== SendingIdentityStatus.ACTIVE) return false;
      if (identity.providerType !== "SENDGRID") return true;
      return identity.providerAuthStatus === "VERIFIED";
    };

    const enrollmentEligible = eligibleManualIdentity(enrollmentIdentity);
    const fallbackEligible = eligibleManualIdentity(campaignDefaultIdentity);

    if (enrollmentIdentity && !enrollmentEligible) {
      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "thread",
        entityId: thread.id,
        eventType: "messages.manual_reply_identity_blocked_provider_not_ready",
        eventSource: EventSource.OPERATOR_ACTION,
        normalizedPayload: {
          reasonCode: "sendgrid_provider_not_ready_for_manual_reply",
          blockedIdentityId: enrollmentIdentity.id,
          source: "thread_enrollment",
          providerType: enrollmentIdentity.providerType,
          providerAuthStatus: enrollmentIdentity.providerAuthStatus,
          providerFailureReasonCode: enrollmentIdentity.providerFailureReasonCode,
          context
        }
      });
    }

    if (campaignDefaultIdentity && !fallbackEligible) {
      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "thread",
        entityId: thread.id,
        eventType: "messages.manual_reply_identity_blocked_provider_not_ready",
        eventSource: EventSource.OPERATOR_ACTION,
        normalizedPayload: {
          reasonCode: "sendgrid_provider_not_ready_for_manual_reply",
          blockedIdentityId: campaignDefaultIdentity.id,
          source: "campaign_default",
          providerType: campaignDefaultIdentity.providerType,
          providerAuthStatus: campaignDefaultIdentity.providerAuthStatus,
          providerFailureReasonCode: campaignDefaultIdentity.providerFailureReasonCode,
          context
        }
      });
    }

    const chosenIdentity = (enrollmentEligible ? enrollmentIdentity : null) ?? (fallbackEligible ? campaignDefaultIdentity : null);
    if (!chosenIdentity) {
      throw new BadRequestException(
        "No provider-ready sending identity found for thread enrollment or campaign default"
      );
    }

    const toEmail = (input.toEmailOverride ?? thread.contact.email ?? "").trim().toLowerCase();
    if (!toEmail) {
      throw new BadRequestException("Recipient email is required for manual send");
    }

    const sendResult = await this.sendGridService.sendOutboundEmail({
      fromEmail: chosenIdentity.fromEmail,
      fromName: chosenIdentity.fromName,
      toEmail,
      subject: input.subject,
      textBody: input.body,
      customArgs: {
        threadId: thread.id,
        campaignId: thread.campaignId,
        contactId: thread.contactId
      }
    });

    const now = new Date();
    const status = sendResult.accepted ? MessageStatus.SENT : MessageStatus.FAILED;

    const message = await prisma.message.create({
      data: {
        threadId: thread.id,
        sequenceEnrollmentId: sequenceEnrollment?.id,
        direction: MessageDirection.OUTBOUND,
        messageType: MessageType.MANUAL,
        sendingIdentityId: chosenIdentity.id,
        subject: input.subject,
        bodyRendered: input.body,
        status,
        providerMessageId: sendResult.providerMessageId,
        timestamp: now
      }
    });

    await prisma.thread.update({
      where: { id: thread.id },
      data: {
        lastActivityAt: now,
        ownershipType: ThreadOwnershipType.OPERATOR,
        threadStatus: ThreadStatus.AWAITING_PROSPECT_REPLY
      }
    });

    await prisma.replySLARecord.updateMany({
      where: {
        threadId: thread.id,
        status: ReplySLARecordStatus.ACTIVE
      },
      data: {
        status: ReplySLARecordStatus.RESPONDED_IN_TIME,
        respondedAt: now
      }
    });

    await prisma.thread.update({
      where: { id: thread.id },
      data: { replySlaStatus: null }
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "message",
      entityId: message.id,
      eventType: sendResult.accepted ? "messages.manual_reply_sent" : "messages.manual_reply_failed",
      eventSource: EventSource.OPERATOR_ACTION,
      normalizedPayload: {
        threadId: thread.id,
        campaignId: thread.campaignId,
        contactId: thread.contactId,
        sequenceEnrollmentId: sequenceEnrollment?.id ?? null,
        sendingIdentityId: chosenIdentity.id,
        sendingIdentitySource: enrollmentIdentity ? "thread_enrollment" : "campaign_default",
        providerMessageId: sendResult.providerMessageId ?? null,
        accepted: sendResult.accepted,
        statusCode: sendResult.statusCode,
        reasonCode: sendResult.reasonCode ?? null,
        providerDetails: sendResult.details ?? null,
        context
      }
    });

    return {
      messageId: message.id,
      threadId: thread.id,
      status: message.status,
      accepted: sendResult.accepted,
      providerMessageId: sendResult.providerMessageId,
      sendingIdentityId: chosenIdentity.id,
      sendingIdentitySource: enrollmentIdentity ? "thread_enrollment" : "campaign_default"
    };
  }
}
