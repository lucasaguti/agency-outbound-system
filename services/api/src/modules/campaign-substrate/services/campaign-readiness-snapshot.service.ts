import { Injectable, NotFoundException } from "@nestjs/common";
import { CampaignStatus } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import type { RequestContext } from "../../auth/session-auth.types";
import { CampaignReadinessService } from "./campaign-readiness.service";

@Injectable()
export class CampaignReadinessSnapshotService {
  private asString(value: unknown): string | undefined {
    return typeof value === "string" ? value : undefined;
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly readinessService: CampaignReadinessService
  ) {}

  private isReadinessMutableStatus(status: unknown): boolean {
    return status === CampaignStatus.DRAFT || status === ("READY" as CampaignStatus);
  }

  async getLatest(campaignId: string) {
    const campaign = await this.prisma.client.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException("Campaign not found");

    const snapshot = await this.prisma.client.campaignReadinessSnapshot.findFirst({
      where: { campaignId },
      orderBy: { computedAt: "desc" }
    });
    if (!snapshot) return null;
    const snapshotId = this.asString(snapshot.id) ?? "";

    const checks = await this.prisma.client.campaignReadinessCheck.findMany({
      where: { readinessSnapshotId: snapshotId },
      orderBy: { orderIndex: "asc" }
    });

    return { snapshot, checks };
  }

  async recomputeAndPersist(campaignId: string, context: RequestContext | undefined) {
    const computed = await this.readinessService.computeReadiness(campaignId, context);

    const snapshot = await this.prisma.client.$transaction(async (tx) => {
      const created = await tx.campaignReadinessSnapshot.create({
        data: {
          campaignId,
          accessAuthReadyStatus: this.readinessService.toDbStatus(computed.groupStatuses.ACCESS_AUTH_READY),
          campaignSubstrateReadyStatus: this.readinessService.toDbStatus(computed.groupStatuses.CAMPAIGN_SUBSTRATE_READY),
          laneInputReadyStatus: this.readinessService.toDbStatus(computed.groupStatuses.LANE_INPUT_READY),
          sendingIdentityReadyStatus: this.readinessService.toDbStatus(computed.groupStatuses.SENDING_IDENTITY_READY),
          launchAuthorityReadyStatus: this.readinessService.toDbStatus(computed.groupStatuses.LAUNCH_AUTHORITY_READY),
          overallReady: computed.overallReady,
          summaryJson: computed.summaryJson,
          detailsJson: {
            checkCount: computed.checks.length,
            groupStatuses: computed.groupStatuses
          }
        }
      });

      if (computed.checks.length > 0) {
        const createdId = this.asString(created.id) ?? "";
        await tx.campaignReadinessCheck.createMany({
          data: computed.checks.map((check) => ({
            readinessSnapshotId: createdId,
            groupKey: check.groupKey,
            checkKey: check.checkKey,
            status: this.readinessService.toDbStatus(check.status),
            message: check.message,
            detailsJson: check.details as object | undefined,
            orderIndex: check.orderIndex
          }))
        });
      }

      const statusCurrent = computed.campaign.status as CampaignStatus;
      const statusNext = this.isReadinessMutableStatus(statusCurrent)
        ? computed.overallReady
          ? ("READY" as CampaignStatus)
          : CampaignStatus.DRAFT
        : statusCurrent;

      await tx.campaign.update({
        where: { id: campaignId },
        data: {
          lastReadinessSnapshotId: this.asString(created.id) ?? null,
          status: statusNext
        }
      });

      return created;
    });

    const checks = await this.prisma.client.campaignReadinessCheck.findMany({
      where: { readinessSnapshotId: this.asString(snapshot.id) ?? "" },
      orderBy: { orderIndex: "asc" }
    });

    return { snapshot, checks, overallReady: computed.overallReady, groupStatuses: computed.groupStatuses };
  }
}

