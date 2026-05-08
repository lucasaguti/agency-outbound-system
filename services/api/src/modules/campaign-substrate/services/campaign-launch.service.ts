import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ActivationStatus, BackgroundJobStatus, BackgroundJobType, CampaignLaunchRecordStatus, CampaignStatus } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import type { RequestContext } from "../../auth/session-auth.types";
import { CampaignReadinessSnapshotService } from "./campaign-readiness-snapshot.service";
import { CampaignLaunchAuditService } from "./campaign-launch-audit.service";

@Injectable()
export class CampaignLaunchService {
  private readonly launchTxGuardsEnabled = true;
  private asString(value: unknown): string | undefined {
    return typeof value === "string" ? value : undefined;
  }

  private asLaneMode(value: unknown): "A" | "B" | "DUAL" {
    return value === "A" || value === "B" || value === "DUAL" ? value : "A";
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly readinessSnapshotService: CampaignReadinessSnapshotService,
    private readonly launchAuditService: CampaignLaunchAuditService
  ) {}

  async requestLaunch(campaignId: string, context: RequestContext | undefined) {
    if (!context?.userId || context.role !== "ADMIN") {
      throw new BadRequestException("Admin context is required to launch campaign");
    }

    const campaign = await this.prisma.client.campaign.findUnique({
      where: { id: campaignId },
      include: {
        dispatchSchedule: true,
        launchRecords: { where: { status: CampaignLaunchRecordStatus.ACCEPTED }, take: 1 }
      }
    });
    if (!campaign) throw new NotFoundException("Campaign not found");

    if (
      !this.launchTxGuardsEnabled &&
      (campaign.launchRecords.length > 0 || Boolean(campaign.launchedAt) || Boolean(campaign.latestLaunchRecordId))
    ) {
      throw new BadRequestException("Campaign already has an accepted launch record");
    }

    const readiness = await this.readinessSnapshotService.recomputeAndPersist(campaignId, context);
    const readinessSnapshotId = this.asString(readiness.snapshot.id) ?? "";
    const playbookId = this.asString(campaign.playbookId) ?? "UNSET";
    const offerId = this.asString(campaign.offerProfileId) ?? "UNSET";
    const sequencePresetId = this.asString(campaign.sequencePresetId) ?? "UNSET";
    const sequenceId = this.asString(campaign.sequenceId) ?? null;
    const geographicCoverageId = this.asString(campaign.geographicCoverageId) ?? "UNSET";
    const sendingIdentityId = this.asString(campaign.sendingIdentityId) ?? "UNSET";
    const dispatchScheduleId = this.asString(campaign.dispatchSchedule?.id) ?? "UNSET";

    if (!readiness.overallReady) {
      const rejected = await this.prisma.client.campaignLaunchRecord.create({
        data: {
          campaignId,
          launchedByUserId: context.userId,
          readinessSnapshotId,
          laneModeSnapshot: this.asLaneMode(campaign.laneMode),
          playbookIdSnapshot: playbookId,
          offerIdSnapshot: offerId,
          sequencePresetIdSnapshot: sequencePresetId,
          sequenceIdSnapshot: sequenceId,
          geographicCoverageIdSnapshot: geographicCoverageId,
          sendingIdentityIdSnapshot: sendingIdentityId,
          dispatchScheduleIdSnapshot: dispatchScheduleId,
          status: CampaignLaunchRecordStatus.REJECTED,
          requestRejectedAt: new Date(),
          rejectionReason: "Readiness checks blocked launch"
        }
      });

      const rejectedId = this.asString(rejected.id) ?? "";
      await this.launchAuditService.createEvent(rejectedId, "REJECTED", {
        blockers: readiness.checks.filter((check) => String(check.status) !== "READY")
      });

      return {
        accepted: false,
        launchRecord: rejected,
        readiness
      };
    }

    const accepted = await this.prisma.client.$transaction(async (tx) => {
      const latest = await tx.campaign.findUnique({
        where: { id: campaignId },
        include: {
          launchRecords: {
            where: {
              status: {
                in: [
                  CampaignLaunchRecordStatus.ACCEPTED,
                  CampaignLaunchRecordStatus.ACTIVATION_QUEUED,
                  CampaignLaunchRecordStatus.ACTIVATION_STARTED,
                  CampaignLaunchRecordStatus.ACTIVATION_COMPLETED
                ]
              }
            },
            orderBy: { createdAt: "desc" },
            take: 1
          }
        }
      });

      if (!latest) {
        throw new NotFoundException("Campaign not found");
      }

      if (latest.launchRecords.length > 0 || Boolean(latest.launchedAt) || Boolean(latest.latestLaunchRecordId)) {
        throw new BadRequestException("Campaign already has an accepted launch record");
      }

      const launchRecord = await tx.campaignLaunchRecord.create({
        data: {
          campaignId,
          launchedByUserId: context.userId,
          readinessSnapshotId,
          laneModeSnapshot: this.asLaneMode(campaign.laneMode),
          playbookIdSnapshot: playbookId,
          offerIdSnapshot: offerId,
          sequencePresetIdSnapshot: sequencePresetId,
          sequenceIdSnapshot: sequenceId,
          geographicCoverageIdSnapshot: geographicCoverageId,
          sendingIdentityIdSnapshot: sendingIdentityId,
          dispatchScheduleIdSnapshot: dispatchScheduleId,
          status: CampaignLaunchRecordStatus.ACCEPTED,
          requestAcceptedAt: new Date()
        }
      });
      const launchRecordId = this.asString(launchRecord.id) ?? "";

      const queuedAt = new Date();

      await tx.campaignActivationRecord.create({
        data: {
          campaignId,
          campaignLaunchRecordId: launchRecordId,
          status: ActivationStatus.QUEUED,
          queuedAt
        }
      });

      await tx.backgroundJob.create({
        data: {
          campaignId,
          jobType: BackgroundJobType.CAMPAIGN_ACTIVATION,
          status: BackgroundJobStatus.QUEUED,
          scheduledAt: queuedAt,
          payloadJson: {
            campaignId,
            campaignLaunchRecordId: launchRecordId
          },
          idempotencyKey: `campaign_activation:${campaignId}:${launchRecordId}`
        }
      });

      const updatedLaunchRecord = await tx.campaignLaunchRecord.update({
        where: { id: launchRecordId },
        data: {
          status: CampaignLaunchRecordStatus.ACTIVATION_QUEUED,
          activationQueuedAt: queuedAt
        }
      });

      await tx.campaign.update({
        where: { id: campaignId },
        data: {
          status: "LAUNCHED" as CampaignStatus,
          launchedAt: new Date(),
          latestLaunchRecordId: updatedLaunchRecord.id
        }
      });

      return updatedLaunchRecord;
    });

    const acceptedId = this.asString(accepted.id) ?? "";
    await this.launchAuditService.createEvent(acceptedId, "REQUESTED", { campaignId, userId: context.userId });
    await this.launchAuditService.createEvent(acceptedId, "ACCEPTED", { readinessSnapshotId });
    await this.launchAuditService.createEvent(acceptedId, "ACTIVATION_QUEUED", {
      campaignId,
      campaignLaunchRecordId: acceptedId
    });

    return {
      accepted: true,
      launchRecord: accepted,
      readiness
    };
  }
}

