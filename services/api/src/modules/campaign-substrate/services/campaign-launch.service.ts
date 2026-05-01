import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { CampaignLaunchRecordStatus, CampaignStatus } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import type { RequestContext } from "../../auth/session-auth.types";
import { CampaignReadinessSnapshotService } from "./campaign-readiness-snapshot.service";
import { CampaignLaunchAuditService } from "./campaign-launch-audit.service";

@Injectable()
export class CampaignLaunchService {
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

    if (campaign.launchRecords.length > 0 || Boolean(campaign.launchedAt) || Boolean(campaign.latestLaunchRecordId)) {
      throw new BadRequestException("Campaign already has an accepted launch record");
    }

    const readiness = await this.readinessSnapshotService.recomputeAndPersist(campaignId, context);
    if (!readiness.overallReady) {
      const rejected = await this.prisma.client.campaignLaunchRecord.create({
        data: {
          campaignId,
          launchedByUserId: context.userId,
          readinessSnapshotId: readiness.snapshot.id,
          laneModeSnapshot: campaign.laneMode ?? "A",
          playbookIdSnapshot: campaign.playbookId,
          offerIdSnapshot: campaign.offerProfileId,
          sequencePresetIdSnapshot: campaign.sequencePresetId,
          sequenceIdSnapshot: campaign.sequenceId,
          geographicCoverageIdSnapshot: campaign.geographicCoverageId ?? "UNSET",
          sendingIdentityIdSnapshot: campaign.sendingIdentityId ?? "UNSET",
          dispatchScheduleIdSnapshot: campaign.dispatchSchedule?.id ?? "UNSET",
          status: CampaignLaunchRecordStatus.REJECTED,
          requestRejectedAt: new Date(),
          rejectionReason: "Readiness checks blocked launch"
        }
      });

      await this.launchAuditService.createEvent(rejected.id, "REJECTED", {
        blockers: readiness.checks.filter((check) => String(check.status) !== "READY")
      });

      return {
        accepted: false,
        launchRecord: rejected,
        readiness
      };
    }

    const accepted = await this.prisma.client.$transaction(async (tx) => {
      const launchRecord = await tx.campaignLaunchRecord.create({
        data: {
          campaignId,
          launchedByUserId: context.userId,
          readinessSnapshotId: readiness.snapshot.id,
          laneModeSnapshot: campaign.laneMode ?? "A",
          playbookIdSnapshot: campaign.playbookId,
          offerIdSnapshot: campaign.offerProfileId,
          sequencePresetIdSnapshot: campaign.sequencePresetId,
          sequenceIdSnapshot: campaign.sequenceId,
          geographicCoverageIdSnapshot: campaign.geographicCoverageId ?? "UNSET",
          sendingIdentityIdSnapshot: campaign.sendingIdentityId ?? "UNSET",
          dispatchScheduleIdSnapshot: campaign.dispatchSchedule?.id ?? "UNSET",
          status: CampaignLaunchRecordStatus.ACCEPTED,
          requestAcceptedAt: new Date()
        }
      });

      await tx.campaign.update({
        where: { id: campaignId },
        data: {
          status: "LAUNCHED" as CampaignStatus,
          launchedAt: new Date(),
          latestLaunchRecordId: launchRecord.id
        }
      });

      return launchRecord;
    });

    await this.launchAuditService.createEvent(accepted.id, "REQUESTED", { campaignId, userId: context.userId });
    await this.launchAuditService.createEvent(accepted.id, "ACCEPTED", { readinessSnapshotId: readiness.snapshot.id });

    return {
      accepted: true,
      launchRecord: accepted,
      readiness
    };
  }
}

