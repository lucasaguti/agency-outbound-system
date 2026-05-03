import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { CampaignStatus, DispatchJobStatus, Prisma } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { CampaignRuntimeSummaryService } from "./campaign-runtime-summary.service";

@Injectable()
export class CampaignPauseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly runtimeSummaryService: CampaignRuntimeSummaryService
  ) {}

  async pauseCampaign(campaignId: string) {
    const campaign = await this.prisma.client.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException("campaign_not_found");
    if (campaign.status !== CampaignStatus.ACTIVE) {
      throw new BadRequestException("campaign_pause_requires_active");
    }

    const now = new Date();
    const canceledStatuses = [DispatchJobStatus.QUEUED, DispatchJobStatus.PLANNED, DispatchJobStatus.READY_TO_SEND, DispatchJobStatus.COMPOSING];

    await this.prisma.client.$transaction(async (tx) => {
      await tx.campaign.update({
        where: { id: campaignId },
        data: {
          status: CampaignStatus.PAUSED,
          pausedAt: now
        }
      });

      await tx.dispatchJob.updateMany({
        where: {
          campaignId,
          status: { in: canceledStatuses }
        },
        data: {
          status: DispatchJobStatus.CANCELED,
          failedAt: now,
          failureReason: "campaign_paused"
        }
      });

      await tx.dispatchEvent.create({
        data: {
          campaignId,
          eventType: "PAUSED",
          occurredAt: now,
          detailsJson: {
            policy: "cancel_queued_unsent_jobs_allow_inflight"
          } as Prisma.InputJsonValue
        }
      });
    });

    await this.runtimeSummaryService.refresh(campaignId);
    return { campaignId, status: CampaignStatus.PAUSED };
  }

  async unpauseCampaign(campaignId: string) {
    const campaign = await this.prisma.client.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException("campaign_not_found");
    if (campaign.status !== CampaignStatus.PAUSED) {
      throw new BadRequestException("campaign_unpause_requires_paused");
    }

    const now = new Date();
    await this.prisma.client.$transaction(async (tx) => {
      await tx.campaign.update({
        where: { id: campaignId },
        data: {
          status: CampaignStatus.ACTIVE
        }
      });

      await tx.dispatchEvent.create({
        data: {
          campaignId,
          eventType: "RESUMED",
          occurredAt: now,
          detailsJson: {
            policy: "resume_planning_from_existing_enrollments"
          } as Prisma.InputJsonValue
        }
      });
    });

    await this.runtimeSummaryService.refresh(campaignId);
    return { campaignId, status: CampaignStatus.ACTIVE };
  }
}

