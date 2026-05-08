import { Injectable, NotFoundException } from "@nestjs/common";
import { LaunchReadinessStatus, type CampaignLaneMode } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import type { RequestContext } from "../../auth/session-auth.types";
import {
  aggregateGroupStatus,
  validateCampaignBasics,
  validateComponents,
  validateLaneInputs,
  validateLaunch,
  validateSendingIdentity
} from "../readiness/validation-rules";
import { LaunchReadinessGroupKeys, LaunchReadinessStatuses, type ReadinessCheckResult } from "../readiness/rule-types";

@Injectable()
export class CampaignReadinessService {
  constructor(private readonly prisma: PrismaService) {}

  private isDnsAuthVerified(status: unknown): boolean {
    if (typeof status !== "string") return false;
    const normalized = status.trim().toUpperCase();
    return normalized === "PASS" || normalized === "VERIFIED";
  }

  private asString(value: unknown): string | null {
    return typeof value === "string" ? value : null;
  }

  private asNumber(value: unknown): number | null {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }

  private asStringArray(value: unknown): string[] | null {
    return Array.isArray(value) && value.every((v) => typeof v === "string") ? value : null;
  }

  private asLaneMode(value: unknown): "A" | "B" | "DUAL" | null {
    return value === "A" || value === "B" || value === "DUAL" ? value : null;
  }

  async computeReadiness(campaignId: string, context: RequestContext | undefined) {
    const campaign = await this.prisma.client.campaign.findUnique({
      where: { id: campaignId },
      include: {
        dispatchSchedule: true,
        templateAssignments: true,
        sendingIdentity: true,
        csvUploads: { orderBy: { uploadedAt: "desc" }, take: 1 },
        candidateDiscoveryConfigs: { orderBy: { updatedAt: "desc" }, take: 1 },
        launchRecords: { where: { status: "ACCEPTED" }, orderBy: { createdAt: "desc" }, take: 1 }
      }
    });
    if (!campaign) throw new NotFoundException("Campaign not found");

    const providerCapability = await this.prisma.client.providerCapabilityState.findFirst({ where: { providerKey: "OPENAI" } });

    const checks: ReadinessCheckResult[] = [];

    checks.push(
      {
        groupKey: LaunchReadinessGroupKeys.ACCESS_AUTH_READY,
        checkKey: "user_authenticated",
        status: context?.userId ? "READY" : "BLOCKED",
        message: context?.userId ? "User authenticated" : "User authentication required",
        orderIndex: 1
      },
      {
        groupKey: LaunchReadinessGroupKeys.ACCESS_AUTH_READY,
        checkKey: "user_admin",
        status: context?.role === "ADMIN" ? "READY" : "BLOCKED",
        message: context?.role === "ADMIN" ? "Admin role confirmed" : "Admin role required",
        orderIndex: 2
      },
      {
        groupKey: LaunchReadinessGroupKeys.ACCESS_AUTH_READY,
        checkKey: "campaign_action_authorized",
        status: context?.sessionId ? "READY" : "BLOCKED",
        message: context?.sessionId ? "Campaign action authorized" : "Campaign action authorization missing",
        orderIndex: 3
      }
    );

    checks.push(
      ...validateCampaignBasics({
        name: this.asString(campaign.campaignName),
        laneMode: this.asLaneMode(campaign.laneMode),
        timezone: this.asString(campaign.dispatchSchedule?.timezone),
        dispatchDays: this.asStringArray(campaign.dispatchSchedule?.dispatchDaysJson),
        dailyDispatchTarget: this.asNumber(campaign.dispatchSchedule?.dailyDispatchTarget)
      }),
      ...validateComponents({
        playbookId: this.asString(campaign.playbookId),
        offerId: this.asString(campaign.offerProfileId),
        sequencePresetId: this.asString(campaign.sequencePresetId),
        sequenceId: this.asString(campaign.sequenceId),
        templateAssignmentCount: campaign.templateAssignments.length,
        geographicCoverageId: this.asString(campaign.geographicCoverageId),
        sendingIdentityId: this.asString(campaign.sendingIdentityId)
      }),
      ...validateLaneInputs((this.asLaneMode(campaign.laneMode) as CampaignLaneMode | null) ?? undefined, {
        csvUploadPresent: campaign.csvUploads.length > 0,
        discoveryConfigPresent: campaign.candidateDiscoveryConfigs.length > 0
      }),
      ...validateSendingIdentity({
        selected: Boolean(campaign.sendingIdentityId),
        status: this.asString(campaign.sendingIdentity?.status),
        verified:
          this.isDnsAuthVerified(campaign.sendingIdentity?.spfStatus) &&
          this.isDnsAuthVerified(campaign.sendingIdentity?.dkimStatus) &&
          this.isDnsAuthVerified(campaign.sendingIdentity?.dmarcStatus)
      })
    );

    const laneMode = this.asLaneMode(campaign.laneMode);
    const laneNeedsOpenAi = laneMode === "B" || laneMode === "DUAL";
    const openAiCapable =
      !laneNeedsOpenAi ||
      (providerCapability ? providerCapability.isConfigured && providerCapability.isEnabled && Boolean(providerCapability.webSearchEnabled) : false);

    checks.push(
      ...validateLaunch({
        campaignStatus: this.asString(campaign.status),
        alreadyLaunched: campaign.launchRecords.length > 0 || Boolean(campaign.launchedAt),
        readinessGroupsPass: false,
        acceptedLaunchRecordExists: campaign.launchRecords.length > 0
      }),
      {
        groupKey: LaunchReadinessGroupKeys.LAUNCH_AUTHORITY_READY,
        checkKey: "openai_web_search_capability",
        status: openAiCapable ? "READY" : "BLOCKED",
        message: openAiCapable ? "OpenAI web-search capability ready" : "OpenAI web-search capability required for lane B/DUAL",
        orderIndex: 241,
        details: { laneNeedsOpenAi, providerCapability }
      }
    );

    const groups = {
      ACCESS_AUTH_READY: aggregateGroupStatus(checks.filter((c) => c.groupKey === LaunchReadinessGroupKeys.ACCESS_AUTH_READY)),
      CAMPAIGN_SUBSTRATE_READY: aggregateGroupStatus(checks.filter((c) => c.groupKey === LaunchReadinessGroupKeys.CAMPAIGN_SUBSTRATE_READY)),
      LANE_INPUT_READY: aggregateGroupStatus(checks.filter((c) => c.groupKey === LaunchReadinessGroupKeys.LANE_INPUT_READY)),
      SENDING_IDENTITY_READY: aggregateGroupStatus(checks.filter((c) => c.groupKey === LaunchReadinessGroupKeys.SENDING_IDENTITY_READY))
    };

    const launchAuthorityChecks = checks.filter((c) => c.groupKey === LaunchReadinessGroupKeys.LAUNCH_AUTHORITY_READY);
    const prereqReady =
      groups.ACCESS_AUTH_READY === "READY" &&
      groups.CAMPAIGN_SUBSTRATE_READY === "READY" &&
      groups.LANE_INPUT_READY === "READY" &&
      groups.SENDING_IDENTITY_READY === "READY";

    const launchChecksPatched = launchAuthorityChecks.map((check) =>
      check.checkKey === "all_readiness_groups_pass"
        ? {
            ...check,
            status: prereqReady ? LaunchReadinessStatuses.READY : LaunchReadinessStatuses.BLOCKED,
            message: prereqReady ? "All readiness groups pass" : "All readiness groups must pass"
          }
        : check
    );

    const nonLaunchChecks = checks.filter((c) => c.groupKey !== LaunchReadinessGroupKeys.LAUNCH_AUTHORITY_READY);
    const allChecks = [...nonLaunchChecks, ...launchChecksPatched].sort((a, b) => a.orderIndex - b.orderIndex);

    const launchAuthorityStatus = aggregateGroupStatus(launchChecksPatched);
    const groupStatuses = {
      ...groups,
      LAUNCH_AUTHORITY_READY: launchAuthorityStatus
    };

    const overallReady = Object.values(groupStatuses).every((status) => status === "READY");

    return {
      campaign,
      checks: allChecks,
      groupStatuses,
      overallReady,
      summaryJson: {
        groupStatuses,
        checkCount: allChecks.length
      }
    };
  }

  toDbStatus(status: "READY" | "BLOCKED" | "NEEDS_REVIEW"): LaunchReadinessStatus {
    if (status === "READY") return LaunchReadinessStatus.READY;
    if (status === "NEEDS_REVIEW") return LaunchReadinessStatus.NEEDS_REVIEW;
    return LaunchReadinessStatus.BLOCKED;
  }
}

