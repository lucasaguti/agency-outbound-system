import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { EventSource, ReplyClassification, prisma } from "@repo/db";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";

interface GenerateSnapshotInput {
  campaignId: string;
  periodStart?: string;
  periodEnd?: string;
  dryRun?: boolean;
}

type EconomicsSnapshotView = Record<string, unknown>;

@Injectable()
export class CampaignEconomicsService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listByCampaign(
    campaignId: string,
    context: TenantRequestContext,
    limit = 25
  ): Promise<EconomicsSnapshotView[]> {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      select: { id: true, clientId: true }
    });

    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    this.assertClientReadable(campaign.clientId, context);

    const snapshots = await prisma.campaignEconomicsSnapshot.findMany({
      where: { campaignId },
      orderBy: [{ periodStart: "desc" }, { createdAt: "desc" }],
      take: Math.max(1, Math.min(limit, 100))
    });

    return snapshots.map((snapshot) => this.toSnapshotView(snapshot));
  }

  async getSnapshot(snapshotId: string, context: TenantRequestContext): Promise<EconomicsSnapshotView> {
    const snapshot = await prisma.campaignEconomicsSnapshot.findUnique({
      where: { id: snapshotId },
      include: {
        campaign: {
          select: {
            id: true,
            clientId: true
          }
        }
      }
    });

    if (!snapshot) {
      throw new NotFoundException("Campaign economics snapshot not found");
    }

    this.assertClientReadable(snapshot.campaign.clientId, context);
    const { campaign, ...rest } = snapshot;
    return this.toSnapshotView(rest);
  }

  async generateSnapshot(input: GenerateSnapshotInput, context: TenantRequestContext): Promise<EconomicsSnapshotView> {
    const campaignId = input.campaignId?.trim();
    if (!campaignId) {
      throw new BadRequestException("campaignId is required");
    }

    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      select: {
        id: true,
        clientId: true
      }
    });

    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    this.assertClientReadable(campaign.clientId, context);

    const now = new Date();
    const periodEnd = input.periodEnd ? new Date(input.periodEnd) : now;
    const periodStart = input.periodStart
      ? new Date(input.periodStart)
      : new Date(periodEnd.getTime() - 7 * 24 * 60 * 60 * 1000);

    if (Number.isNaN(periodStart.getTime()) || Number.isNaN(periodEnd.getTime())) {
      throw new BadRequestException("periodStart/periodEnd must be valid ISO date strings");
    }
    if (periodStart > periodEnd) {
      throw new BadRequestException("periodStart must be <= periodEnd");
    }

    const [emailsSent, replies, handoffCount] = await Promise.all([
      prisma.message.count({
        where: {
          direction: "OUTBOUND",
          timestamp: {
            gte: periodStart,
            lte: periodEnd
          },
          thread: {
            campaignId
          }
        }
      }),
      prisma.reply.findMany({
        where: {
          timestamp: {
            gte: periodStart,
            lte: periodEnd
          },
          thread: {
            campaignId
          }
        },
        select: {
          replyClassification: true
        }
      }),
      prisma.handoff.count({
        where: {
          campaignId,
          createdAt: {
            gte: periodStart,
            lte: periodEnd
          }
        }
      })
    ]);

    const replyCount = replies.length;
    const qualifiedReplyCount = replies.filter(
      (reply) =>
        reply.replyClassification === ReplyClassification.POSITIVE ||
        reply.replyClassification === ReplyClassification.REFERRAL
    ).length;

    const infraCostEstimate = Number((emailsSent * 0.02).toFixed(2));
    const dataCostEstimate = Number((emailsSent * 0.01).toFixed(2));
    const verificationCostEstimate = Number((emailsSent * 0.005).toFixed(2));
    const toolingCostEstimate = Number((emailsSent * 0.003).toFixed(2));
    const estimatedTotalCost = Number(
      (infraCostEstimate + dataCostEstimate + verificationCostEstimate + toolingCostEstimate).toFixed(2)
    );

    const estimatedCostPerReply = replyCount > 0 ? Number((estimatedTotalCost / replyCount).toFixed(2)) : null;
    const estimatedCostPerQualifiedReply =
      qualifiedReplyCount > 0 ? Number((estimatedTotalCost / qualifiedReplyCount).toFixed(2)) : null;
    const estimatedCostPerHandoff = handoffCount > 0 ? Number((estimatedTotalCost / handoffCount).toFixed(2)) : null;

    const snapshotPayload = {
      campaignId,
      periodStart,
      periodEnd,
      emailsSent,
      infraCostEstimate,
      dataCostEstimate,
      verificationCostEstimate,
      toolingCostEstimate,
      estimatedTotalCost,
      replyCount,
      qualifiedReplyCount,
      handoffCount,
      estimatedCostPerReply,
      estimatedCostPerQualifiedReply,
      estimatedCostPerHandoff
    };

    if (input.dryRun) {
      return this.toSnapshotView({
        ...snapshotPayload,
        dryRun: true
      });
    }

    const snapshot = await prisma.campaignEconomicsSnapshot.create({
      data: snapshotPayload
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "campaign_economics_snapshot",
      entityId: snapshot.id,
      eventType: "campaign-economics.snapshot_generated",
      eventSource: EventSource.SCHEDULED_JOB,
      normalizedPayload: {
        campaignId,
        periodStart: periodStart.toISOString(),
        periodEnd: periodEnd.toISOString(),
        snapshotId: snapshot.id
      }
    });

    return this.toSnapshotView(snapshot);
  }

  async getPlaceholder() {
    return {
      module: "campaign-economics",
      status: "ok"
    };
  }

  async writePlaceholder(dto: BaseWriteDto, context: TenantRequestContext) {
    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "campaign-economics",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("campaign-economics", dto.action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload: dto.payload ?? {}
      }
    });

    return {
      module: "campaign-economics",
      action: dto.action,
      eventId: event.id
    };
  }

  private assertClientReadable(clientId: string, context: TenantRequestContext) {
    if (context.principalType === "client") {
      const effectiveClientId = context.clientId ?? context.tenantId;
      if (!effectiveClientId || effectiveClientId !== clientId) {
        throw new ForbiddenException("Cross-tenant access is forbidden");
      }
    }
  }

  private toSnapshotView(value: Record<string, unknown>) {
    return JSON.parse(
      JSON.stringify(value, (_key, nestedValue: unknown) => {
        if (nestedValue && typeof nestedValue === "object" && "toNumber" in (nestedValue as object)) {
          const decimalLike = nestedValue as { toNumber?: () => number; toString?: () => string };
          if (typeof decimalLike.toNumber === "function") {
            return decimalLike.toNumber();
          }
          if (typeof decimalLike.toString === "function") {
            return decimalLike.toString();
          }
        }
        return nestedValue;
      })
    ) as EconomicsSnapshotView;
  }
}
