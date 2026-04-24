import { Injectable, NotFoundException } from "@nestjs/common";
import { LeadPoolWarningStatus, SequenceEnrollmentStatus, SuppressionScope, ThreadStatus, prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreateLeadPoolSnapshotDto } from "./dto/create-lead-pool-snapshot.dto";

@Injectable()
export class LeadPoolService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listSnapshots(input?: {
    campaignId?: string;
    clientId?: string;
    warningStatus?: LeadPoolWarningStatus;
    limit?: number;
  }) {
    const limit = typeof input?.limit === "number" ? Math.min(Math.max(input.limit, 1), 200) : 100;
    return prisma.leadPoolSnapshot.findMany({
      where: {
        ...(input?.campaignId ? { campaignId: input.campaignId } : {}),
        ...(input?.warningStatus ? { warningStatus: input.warningStatus } : {}),
        ...(input?.clientId ? { campaign: { clientId: input.clientId } } : {})
      },
      include: {
        campaign: true
      },
      orderBy: [{ capturedAt: "desc" }],
      take: limit
    });
  }

  async getSnapshot(snapshotId: string) {
    const snapshot = await prisma.leadPoolSnapshot.findUnique({
      where: { id: snapshotId },
      include: {
        campaign: true
      }
    });

    if (!snapshot) {
      throw new NotFoundException("Lead-pool snapshot not found");
    }

    return snapshot;
  }

  async listByCampaign(campaignId: string, limit = 20) {
    return prisma.leadPoolSnapshot.findMany({
      where: { campaignId },
      orderBy: [{ capturedAt: "desc" }],
      take: Math.max(1, Math.min(limit, 100))
    });
  }

  async createSnapshot(dto: CreateLeadPoolSnapshotDto, context: TenantRequestContext) {
    const campaign = await prisma.campaign.findUnique({ where: { id: dto.campaignId } });
    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    const accountsContactedCount = await prisma.thread
      .findMany({
        where: {
          campaignId: dto.campaignId,
          threadStatus: {
            in: [
              ThreadStatus.AUTOMATED_ACTIVE,
              ThreadStatus.AWAITING_PROSPECT_REPLY,
              ThreadStatus.HUMAN_OWNED,
              ThreadStatus.HANDOFF_SCHEDULED,
              ThreadStatus.HANDOFF_HELD,
              ThreadStatus.CLOSED_WON,
              ThreadStatus.CLOSED_LOST,
              ThreadStatus.SUPPRESSED
            ]
          }
        },
        select: { accountId: true },
        distinct: ["accountId"]
      })
      .then((rows) => rows.length);

    const contactsContactedCount = await prisma.thread
      .findMany({
        where: {
          campaignId: dto.campaignId,
          threadStatus: {
            in: [
              ThreadStatus.AUTOMATED_ACTIVE,
              ThreadStatus.AWAITING_PROSPECT_REPLY,
              ThreadStatus.HUMAN_OWNED,
              ThreadStatus.HANDOFF_SCHEDULED,
              ThreadStatus.HANDOFF_HELD,
              ThreadStatus.CLOSED_WON,
              ThreadStatus.CLOSED_LOST,
              ThreadStatus.SUPPRESSED
            ]
          }
        },
        select: { contactId: true },
        distinct: ["contactId"]
      })
      .then((rows) => rows.length);

    const totalContactsInClient = await prisma.contact.count({
      where: {
        ...(campaign.clientId ? { clientId: campaign.clientId } : {})
      }
    });

    const cooldownPopulationCount = await prisma.suppressionRecord.count({
      where: {
        activeFlag: true,
        reason: "COOLDOWN",
        OR: [
          { scope: SuppressionScope.GLOBAL },
          ...(campaign.clientId ? [{ scope: SuppressionScope.CLIENT, clientId: campaign.clientId }] : []),
          { scope: SuppressionScope.CAMPAIGN, campaignId: campaign.id }
        ]
      }
    });

    const estimatedTotalAccountsInScope = dto.estimatedTotalAccountsInScope ?? null;
    const accountsRemainingEstimate =
      estimatedTotalAccountsInScope === null
        ? null
        : Math.max(estimatedTotalAccountsInScope - accountsContactedCount, 0);
    const contactsRemainingEstimate = Math.max(totalContactsInClient - contactsContactedCount, 0);

    const activeOrQueued = await prisma.sequenceEnrollment.count({
      where: {
        campaignId: campaign.id,
        status: {
          in: [SequenceEnrollmentStatus.QUEUED, SequenceEnrollmentStatus.ACTIVE]
        }
      }
    });

    const denominator = Math.max(contactsContactedCount, 1);
    const replySaturationIndicator = Number((activeOrQueued / denominator).toFixed(4));

    const warningRemainingThreshold = dto.warningRemainingThreshold ?? 25;
    let warningStatus: LeadPoolWarningStatus = LeadPoolWarningStatus.NORMAL;
    if (contactsRemainingEstimate <= 0) {
      warningStatus = LeadPoolWarningStatus.EXHAUSTED;
    } else if (contactsRemainingEstimate <= Math.max(5, Math.floor(warningRemainingThreshold / 2))) {
      warningStatus = LeadPoolWarningStatus.CONSTRAINED;
    } else if (contactsRemainingEstimate <= warningRemainingThreshold) {
      warningStatus = LeadPoolWarningStatus.WATCH;
    }

    const snapshot = await prisma.leadPoolSnapshot.create({
      data: {
        campaignId: campaign.id,
        estimatedTotalAccountsInScope,
        accountsContactedCount,
        accountsRemainingEstimate,
        contactsContactedCount,
        contactsRemainingEstimate,
        replySaturationIndicator,
        cooldownPopulationCount,
        warningStatus
      }
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "lead_pool_snapshot",
      entityId: snapshot.id,
      eventType: moduleScope("lead-pool", "snapshot_created"),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        context,
        payload: {
          campaignId: campaign.id,
          accountsContactedCount,
          contactsContactedCount,
          contactsRemainingEstimate,
          cooldownPopulationCount,
          warningStatus
        }
      }
    });

    return snapshot;
  }
}
