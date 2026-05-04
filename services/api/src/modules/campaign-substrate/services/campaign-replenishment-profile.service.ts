import { Injectable } from "@nestjs/common";
import { CandidateSourceLane } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import {
  computeTargetPoolSize,
  computeWeeklyRequiredCandidates
} from "../readiness/replenishment-rules";

export function buildReplenishmentSnapshot(input: { dailyDispatchTarget: number; activeDispatchDaysCount: number; bufferPercent?: number }) {
  const weeklyRequiredCandidates = computeWeeklyRequiredCandidates(input.dailyDispatchTarget, input.activeDispatchDaysCount);
  const bufferPercent = input.bufferPercent ?? 20;
  const targetPoolSize = computeTargetPoolSize(weeklyRequiredCandidates, bufferPercent);
  return {
    weeklyRequiredCandidates,
    bufferPercent,
    targetPoolSize
  };
}

export function getDefaultWeeklyAnchor() {
  return {
    weeklyAnchorDay: "MONDAY",
    weeklyAnchorTime: "00:05"
  } as const;
}

export function resolveProfileEnablement(laneMode: "A" | "B" | "DUAL" | null | undefined): {
  isEnabled: boolean;
  applicableLaneSource: CandidateSourceLane;
} {
  if (laneMode === "B" || laneMode === "DUAL") {
    return { isEnabled: true, applicableLaneSource: CandidateSourceLane.B };
  }
  return { isEnabled: false, applicableLaneSource: CandidateSourceLane.B };
}

@Injectable()
export class CampaignReplenishmentProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async ensureForCampaign(campaignId: string) {
    const campaign = await this.prisma.client.campaign.findUnique({
      where: { id: campaignId },
      include: { dispatchSchedule: true }
    });
    if (!campaign) return null;

    const enablement = resolveProfileEnablement(campaign.laneMode ?? undefined);
    if (!enablement.isEnabled) {
      const anchor = getDefaultWeeklyAnchor();
      return this.prisma.client.campaignReplenishmentProfile.upsert({
        where: { campaignId },
        create: {
          campaignId,
          isEnabled: false,
          applicableLaneSource: enablement.applicableLaneSource,
          timezoneSnapshot: campaign.dispatchSchedule?.timezone ?? "UTC",
          weeklyAnchorDay: anchor.weeklyAnchorDay,
          weeklyAnchorTime: anchor.weeklyAnchorTime,
          dailyDispatchTargetSnapshot: campaign.dispatchSchedule?.dailyDispatchTarget ?? 0,
          activeDispatchDaysCountSnapshot: campaign.dispatchSchedule?.activeDispatchDaysCount ?? 0,
          weeklyRequiredCandidates: 0,
          bufferPercent: 20,
          targetPoolSize: 0
        },
        update: { isEnabled: false, applicableLaneSource: enablement.applicableLaneSource }
      });
    }

    const dailyDispatchTarget = campaign.dispatchSchedule?.dailyDispatchTarget ?? 0;
    const activeDispatchDaysCount = campaign.dispatchSchedule?.activeDispatchDaysCount ?? 0;
    const snapshot = buildReplenishmentSnapshot({ dailyDispatchTarget, activeDispatchDaysCount, bufferPercent: 20 });
    const anchor = getDefaultWeeklyAnchor();

    return this.prisma.client.campaignReplenishmentProfile.upsert({
      where: { campaignId },
      create: {
        campaignId,
        isEnabled: true,
        applicableLaneSource: enablement.applicableLaneSource,
        timezoneSnapshot: campaign.dispatchSchedule?.timezone ?? "UTC",
        weeklyAnchorDay: anchor.weeklyAnchorDay,
        weeklyAnchorTime: anchor.weeklyAnchorTime,
        dailyDispatchTargetSnapshot: dailyDispatchTarget,
        activeDispatchDaysCountSnapshot: activeDispatchDaysCount,
        weeklyRequiredCandidates: snapshot.weeklyRequiredCandidates,
        bufferPercent: snapshot.bufferPercent,
        targetPoolSize: snapshot.targetPoolSize
      },
      update: {
        isEnabled: true,
        applicableLaneSource: enablement.applicableLaneSource,
        timezoneSnapshot: campaign.dispatchSchedule?.timezone ?? "UTC",
        weeklyAnchorDay: anchor.weeklyAnchorDay,
        weeklyAnchorTime: anchor.weeklyAnchorTime,
        dailyDispatchTargetSnapshot: dailyDispatchTarget,
        activeDispatchDaysCountSnapshot: activeDispatchDaysCount,
        weeklyRequiredCandidates: snapshot.weeklyRequiredCandidates,
        bufferPercent: snapshot.bufferPercent,
        targetPoolSize: snapshot.targetPoolSize
      }
    });
  }
}

