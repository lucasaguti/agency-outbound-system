import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { EventSource, ReplySLARecordStatus, TakeoverStatus, ThreadOwnershipType, ThreadStatus, prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { EventLedgerService } from "../event-ledger/event-ledger.service";

@Injectable()
export class ThreadsService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listQueue(context: TenantRequestContext) {
    const queue = await prisma.replySLARecord.findMany({
      where: {
        status: ReplySLARecordStatus.ACTIVE,
        ...(context.principalType === "client" && context.clientId
          ? { thread: { clientId: context.clientId } }
          : {})
      },
      include: {
        thread: {
          include: {
            client: { select: { id: true, displayName: true } },
            campaign: { select: { id: true, campaignName: true } },
            account: { select: { id: true, accountName: true } },
            contact: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                buyerRoleClassification: true
              }
            }
          }
        },
        reply: {
          select: {
            id: true,
            timestamp: true,
            replyClassification: true,
            priorityLevel: true,
            takeoverStatus: true
          }
        }
      },
      orderBy: [{ dueAt: "asc" }]
    });

    const now = Date.now();
    return queue.map((record) => ({
      id: record.id,
      replyId: record.replyId,
      threadId: record.threadId,
      campaignId: record.campaignId,
      dueAt: record.dueAt,
      startedAt: record.startedAt,
      slaMinutes: record.slaMinutes,
      msRemaining: record.dueAt.getTime() - now,
      reply: record.reply,
      thread: {
        id: record.thread.id,
        threadStatus: record.thread.threadStatus,
        ownershipType: record.thread.ownershipType,
        lastActivityAt: record.thread.lastActivityAt,
        client: record.thread.client,
        campaign: record.thread.campaign,
        account: record.thread.account,
        contact: record.thread.contact
      }
    }));
  }

  async getThreadDetail(threadId: string, context: TenantRequestContext) {
    const thread = await prisma.thread.findUnique({
      where: { id: threadId },
      include: {
        client: { select: { id: true, displayName: true, status: true } },
        campaign: {
          select: {
            id: true,
            campaignName: true,
            status: true,
            handoffType: true,
            icpSummary: true,
            personalizationMode: true,
            offerProfile: {
              select: {
                id: true,
                offerName: true,
                targetOutcome: true,
                mechanism: true,
                primaryValueProposition: true,
                primaryCta: true
              }
            }
          }
        },
        account: {
          select: {
            id: true,
            accountName: true,
            websiteOrDomain: true,
            geography: true,
            accountType: true,
            industrySegment: true,
            highValueAccountFlag: true
          }
        },
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            buyerRoleClassification: true,
            location: true,
            timezone: true,
            title: true,
            linkedinUrl: true
          }
        },
        messages: {
          orderBy: { timestamp: "asc" },
          select: {
            id: true,
            direction: true,
            messageType: true,
            subject: true,
            bodyRendered: true,
            status: true,
            timestamp: true,
            providerMessageId: true,
            sendingIdentityId: true,
            sequenceEnrollmentId: true
          }
        },
        replies: {
          orderBy: { timestamp: "asc" },
          include: {
            message: {
              select: {
                id: true,
                subject: true,
                bodyRendered: true,
                timestamp: true,
                providerMessageId: true
              }
            },
            replySlaRecord: true
          }
        },
        handoffs: {
          orderBy: { updatedAt: "desc" }
        },
        assignedOperator: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

    if (!thread) {
      throw new NotFoundException("Thread not found");
    }

    this.assertThreadAccess(thread.clientId, context);

    return thread;
  }

  async takeoverThread(threadId: string, context: TenantRequestContext) {
    if (context.principalType !== "operator") {
      throw new ForbiddenException("Only operator principals can take over threads");
    }

    const operatorUserId = context.operatorUserId ?? context.principalId;
    if (!operatorUserId) {
      throw new BadRequestException("Unable to resolve operator identity for takeover");
    }

    const thread = await prisma.thread.findUnique({
      where: { id: threadId },
      select: {
        id: true,
        clientId: true,
        campaignId: true,
        accountId: true,
        contactId: true,
        assignedOperatorId: true,
        ownershipType: true,
        threadStatus: true
      }
    });

    if (!thread) {
      throw new NotFoundException("Thread not found");
    }

    const now = new Date();
    const updated = await prisma.thread.update({
      where: { id: threadId },
      data: {
        assignedOperatorId: operatorUserId,
        ownershipType: ThreadOwnershipType.OPERATOR,
        threadStatus: ThreadStatus.HUMAN_OWNED,
        lastActivityAt: now
      }
    });

    await prisma.reply.updateMany({
      where: {
        threadId,
        requiresHumanTakeover: true,
        takeoverStatus: TakeoverStatus.PENDING
      },
      data: {
        takeoverStatus: TakeoverStatus.ASSIGNED
      }
    });

    await prisma.replySLARecord.updateMany({
      where: {
        threadId,
        status: ReplySLARecordStatus.ACTIVE
      },
      data: {
        assignedOperatorId: operatorUserId
      }
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "thread",
      entityId: threadId,
      eventType: "threads.thread_taken_over",
      eventSource: EventSource.OPERATOR_ACTION,
      normalizedPayload: {
        previousAssignedOperatorId: thread.assignedOperatorId,
        assignedOperatorId: operatorUserId,
        previousOwnershipType: thread.ownershipType,
        nextOwnershipType: ThreadOwnershipType.OPERATOR,
        previousThreadStatus: thread.threadStatus,
        nextThreadStatus: ThreadStatus.HUMAN_OWNED,
        context,
        takenOverAt: now.toISOString()
      }
    });

    return {
      threadId: updated.id,
      assignedOperatorId: updated.assignedOperatorId,
      ownershipType: updated.ownershipType,
      threadStatus: updated.threadStatus,
      lastActivityAt: updated.lastActivityAt
    };
  }

  private assertThreadAccess(threadClientId: string | null, context: TenantRequestContext) {
    if (context.principalType === "client" && context.clientId && context.clientId !== threadClientId) {
      throw new ForbiddenException("Cross-tenant thread access is forbidden");
    }
  }
}
