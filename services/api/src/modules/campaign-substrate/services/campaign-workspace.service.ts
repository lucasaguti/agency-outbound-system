import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import type { RequestContext } from "../../auth/session-auth.types";
import { CampaignSubstrateCampaignService } from "./campaign-substrate-campaign.service";
import { CampaignLaneInputService } from "./campaign-lane-input.service";

type UpdateBasicsInput = {
  name?: string;
  laneMode?: "A" | "B" | "DUAL";
  timezone?: string;
  dispatchDays?: string[];
  dailyDispatchTarget?: number;
};

type UpdateComponentsInput = {
  playbookId?: string;
  offerId?: string;
  sequencePresetId?: string;
  sequenceId?: string;
  geographicCoverageId?: string;
  sendingIdentityId?: string;
  templateAssignments?: Array<{ templateId: string; sequenceStepId?: string; orderIndex: number }>;
};

@Injectable()
export class CampaignWorkspaceService {
  private asString(value: unknown): string | undefined {
    return typeof value === "string" && value.trim().length > 0 ? value : undefined;
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly substrateCampaignService: CampaignSubstrateCampaignService,
    private readonly laneInputService: CampaignLaneInputService
  ) {}

  async getWorkspacePayload(campaignId: string) {
    const campaign = await this.prisma.client.campaign.findUnique({
      where: { id: campaignId },
      include: {
        playbook: true,
        offerProfile: true,
        sequencePreset: true,
        sequence: { include: { steps: { orderBy: { stepNumber: "asc" } } } },
        geographicCoverage: true,
        sendingIdentity: true,
        dispatchSchedule: true,
        templateAssignments: { orderBy: { orderIndex: "asc" } },
        substrateSnapshots: { orderBy: { computedAt: "desc" }, take: 1 }
      }
    });
    if (!campaign) throw new NotFoundException("Campaign not found");

    const [laneInputs, latestReadiness, latestReadinessChecks, latestLaunchRecord] = await Promise.all([
      this.laneInputService.getLaneInputPresenceSummary(campaignId),
      this.prisma.client.campaignReadinessSnapshot.findFirst({ where: { campaignId }, orderBy: { computedAt: "desc" } }),
      this.prisma.client.campaignReadinessSnapshot
        .findFirst({ where: { campaignId }, orderBy: { computedAt: "desc" } })
        .then((s) =>
          this.asString(s?.id)
            ? this.prisma.client.campaignReadinessCheck.findMany({
                where: { readinessSnapshotId: this.asString(s?.id) },
                orderBy: { orderIndex: "asc" }
              })
            : []
        ),
      this.prisma.client.campaignLaunchRecord.findFirst({ where: { campaignId }, orderBy: { createdAt: "desc" } })
    ]);

    return {
      campaign,
      laneInputs,
      latestReadinessSnapshot: latestReadiness,
      latestReadinessChecks,
      latestLaunchRecord,
      readinessState: latestReadiness ? "LATEST_AVAILABLE" : "STALE_UNTIL_STEP05",
      futureSections: {
        candidateTest: { enabled: false, reason: "Phase 3 future placeholder only" }
      }
    };
  }

  async updateBasics(campaignId: string, input: UpdateBasicsInput, context: RequestContext) {
    await this.substrateCampaignService.updateCampaign(
      campaignId,
      {
        name: input.name,
        laneMode: input.laneMode,
        dispatchSchedule:
          input.timezone && input.dispatchDays && input.dailyDispatchTarget
            ? {
                timezone: input.timezone,
                dispatchDays: input.dispatchDays,
                dailyDispatchTarget: input.dailyDispatchTarget
              }
            : undefined
      },
      context
    );
    return this.getWorkspacePayload(campaignId);
  }

  async updateComponents(campaignId: string, input: UpdateComponentsInput, context: RequestContext) {
    await this.substrateCampaignService.updateCampaign(
      campaignId,
      {
        playbookId: input.playbookId,
        offerId: input.offerId,
        sequencePresetId: input.sequencePresetId,
        geographicCoverageId: input.geographicCoverageId,
        sendingIdentityId: input.sendingIdentityId,
        templateAssignments: input.templateAssignments
      },
      context
    );

    if (input.sequenceId) {
      await this.prisma.client.campaign.update({ where: { id: campaignId }, data: { sequenceId: input.sequenceId } });
    }

    return this.getWorkspacePayload(campaignId);
  }
}

