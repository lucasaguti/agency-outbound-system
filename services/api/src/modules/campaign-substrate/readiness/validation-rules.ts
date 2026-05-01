import {
  LaunchReadinessGroupKeys,
  LaunchReadinessStatuses,
  type CampaignLaneMode,
  type LaunchableCampaignStatus,
  type ReadinessCheckResult
} from "./rule-types";

type BasicsInput = {
  name?: string | null;
  laneMode?: CampaignLaneMode | null;
  timezone?: string | null;
  dispatchDays?: string[] | null;
  dailyDispatchTarget?: number | null;
};

type ComponentsInput = {
  playbookId?: string | null;
  offerId?: string | null;
  sequencePresetId?: string | null;
  sequenceId?: string | null;
  templateAssignmentCount?: number | null;
  geographicCoverageId?: string | null;
  sendingIdentityId?: string | null;
};

type LaneInputs = {
  csvUploadPresent?: boolean;
  discoveryConfigPresent?: boolean;
};

type SendingIdentityInput = {
  selected?: boolean;
  status?: string | null;
  verified?: boolean;
};

type LaunchInput = {
  campaignStatus?: string | null;
  alreadyLaunched?: boolean;
  readinessGroupsPass?: boolean;
  acceptedLaunchRecordExists?: boolean;
};

const usableIdentityStatuses = new Set(["ACTIVE", "AUTHENTICATED", "WARMING"]);
const launchableStatuses = new Set<LaunchableCampaignStatus | string>(["READY", "APPROVED"]);

function blocked(check: Omit<ReadinessCheckResult, "status">): ReadinessCheckResult {
  return { ...check, status: LaunchReadinessStatuses.BLOCKED };
}

function ready(check: Omit<ReadinessCheckResult, "status">): ReadinessCheckResult {
  return { ...check, status: LaunchReadinessStatuses.READY };
}

export function validateCampaignBasics(input: BasicsInput): ReadinessCheckResult[] {
  const groupKey = LaunchReadinessGroupKeys.CAMPAIGN_SUBSTRATE_READY;
  return [
    (input.name ?? "").trim().length > 0
      ? ready({ groupKey, checkKey: "name_required", message: "Campaign name present", orderIndex: 10 })
      : blocked({ groupKey, checkKey: "name_required", message: "Campaign name is required", orderIndex: 10 }),
    input.laneMode && ["A", "B", "DUAL"].includes(input.laneMode)
      ? ready({ groupKey, checkKey: "lane_mode_required", message: "Lane mode valid", orderIndex: 20 })
      : blocked({ groupKey, checkKey: "lane_mode_required", message: "laneMode must be A, B, or DUAL", orderIndex: 20 }),
    (input.timezone ?? "").trim().length > 0
      ? ready({ groupKey, checkKey: "timezone_required", message: "Timezone present", orderIndex: 30 })
      : blocked({ groupKey, checkKey: "timezone_required", message: "Timezone is required", orderIndex: 30 }),
    typeof input.dailyDispatchTarget === "number" && input.dailyDispatchTarget > 0
      ? ready({ groupKey, checkKey: "daily_dispatch_target_positive", message: "Daily dispatch target valid", orderIndex: 40 })
      : blocked({ groupKey, checkKey: "daily_dispatch_target_positive", message: "dailyDispatchTarget must be > 0", orderIndex: 40 }),
    Array.isArray(input.dispatchDays) && input.dispatchDays.length > 0
      ? ready({ groupKey, checkKey: "dispatch_days_present", message: "Dispatch days selected", orderIndex: 50 })
      : blocked({ groupKey, checkKey: "dispatch_days_present", message: "At least one dispatch day is required", orderIndex: 50 })
  ];
}

export function validateComponents(input: ComponentsInput): ReadinessCheckResult[] {
  const groupKey = LaunchReadinessGroupKeys.CAMPAIGN_SUBSTRATE_READY;
  const checks: Array<[boolean, string, string, number]> = [
    [Boolean(input.playbookId), "playbook_required", "Playbook required", 60],
    [Boolean(input.offerId), "offer_required", "Offer required", 70],
    [Boolean(input.sequencePresetId), "sequence_preset_required", "Sequence preset required", 80],
    [Boolean(input.sequenceId), "sequence_resolved_required", "Resolved sequence required", 90],
    [(input.templateAssignmentCount ?? 0) > 0, "template_assignment_required", "At least one template assignment required", 100],
    [Boolean(input.geographicCoverageId), "geography_required", "Geography required", 110],
    [Boolean(input.sendingIdentityId), "sending_identity_selection_required", "Sending identity required", 120]
  ];
  return checks.map(([pass, checkKey, message, orderIndex]) =>
    pass ? ready({ groupKey, checkKey, message: `${message}: pass`, orderIndex }) : blocked({ groupKey, checkKey, message, orderIndex })
  );
}

export function validateLaneInputs(laneMode: CampaignLaneMode | undefined, input: LaneInputs): ReadinessCheckResult[] {
  const groupKey = LaunchReadinessGroupKeys.LANE_INPUT_READY;
  if (!laneMode) {
    return [blocked({ groupKey, checkKey: "lane_mode_missing", message: "Lane mode required before lane-input validation", orderIndex: 130 })];
  }
  if (laneMode === "A") {
    return [
      input.csvUploadPresent
        ? ready({ groupKey, checkKey: "lane_a_csv_present", message: "Lane A CSV upload present", orderIndex: 140 })
        : blocked({ groupKey, checkKey: "lane_a_csv_present", message: "Lane A requires CSV upload metadata", orderIndex: 140 })
    ];
  }
  if (laneMode === "B") {
    return [
      input.discoveryConfigPresent
        ? ready({ groupKey, checkKey: "lane_b_discovery_present", message: "Lane B discovery config present", orderIndex: 150 })
        : blocked({ groupKey, checkKey: "lane_b_discovery_present", message: "Lane B requires discovery config", orderIndex: 150 })
    ];
  }
  return [
    input.csvUploadPresent
      ? ready({ groupKey, checkKey: "lane_dual_csv_present", message: "DUAL CSV upload present", orderIndex: 160 })
      : blocked({ groupKey, checkKey: "lane_dual_csv_present", message: "DUAL requires CSV upload metadata", orderIndex: 160 }),
    input.discoveryConfigPresent
      ? ready({ groupKey, checkKey: "lane_dual_discovery_present", message: "DUAL discovery config present", orderIndex: 170 })
      : blocked({ groupKey, checkKey: "lane_dual_discovery_present", message: "DUAL requires discovery config", orderIndex: 170 })
  ];
}

export function validateSendingIdentity(input: SendingIdentityInput): ReadinessCheckResult[] {
  const groupKey = LaunchReadinessGroupKeys.SENDING_IDENTITY_READY;
  return [
    input.selected
      ? ready({ groupKey, checkKey: "identity_selected", message: "Sending identity selected", orderIndex: 180 })
      : blocked({ groupKey, checkKey: "identity_selected", message: "Sending identity must be selected", orderIndex: 180 }),
    input.status && usableIdentityStatuses.has(input.status)
      ? ready({ groupKey, checkKey: "identity_status_usable", message: "Sending identity status usable", orderIndex: 190 })
      : blocked({ groupKey, checkKey: "identity_status_usable", message: "Sending identity must be active/usable", orderIndex: 190 }),
    input.verified
      ? ready({ groupKey, checkKey: "identity_verified", message: "Sending identity verified", orderIndex: 200 })
      : blocked({ groupKey, checkKey: "identity_verified", message: "Sending identity must be verified", orderIndex: 200 })
  ];
}

export function validateLaunch(input: LaunchInput): ReadinessCheckResult[] {
  const groupKey = LaunchReadinessGroupKeys.LAUNCH_AUTHORITY_READY;
  return [
    input.campaignStatus && launchableStatuses.has(input.campaignStatus)
      ? ready({ groupKey, checkKey: "campaign_status_launchable", message: "Campaign status is launchable", orderIndex: 210 })
      : blocked({ groupKey, checkKey: "campaign_status_launchable", message: "Campaign status must be READY (or APPROVED compatibility)", orderIndex: 210 }),
    !input.alreadyLaunched
      ? ready({ groupKey, checkKey: "campaign_not_already_launched", message: "Campaign not already launched", orderIndex: 220 })
      : blocked({ groupKey, checkKey: "campaign_not_already_launched", message: "Campaign is already launched", orderIndex: 220 }),
    Boolean(input.readinessGroupsPass)
      ? ready({ groupKey, checkKey: "all_readiness_groups_pass", message: "All readiness groups pass", orderIndex: 230 })
      : blocked({ groupKey, checkKey: "all_readiness_groups_pass", message: "All readiness groups must pass", orderIndex: 230 }),
    !input.acceptedLaunchRecordExists
      ? ready({ groupKey, checkKey: "no_existing_accepted_launch_record", message: "No existing accepted launch record", orderIndex: 240 })
      : blocked({ groupKey, checkKey: "no_existing_accepted_launch_record", message: "Accepted launch record already exists", orderIndex: 240 })
  ];
}

export function aggregateGroupStatus(checks: ReadinessCheckResult[]): "READY" | "BLOCKED" | "NEEDS_REVIEW" {
  if (checks.some((c) => c.status === LaunchReadinessStatuses.BLOCKED)) return LaunchReadinessStatuses.BLOCKED;
  if (checks.some((c) => c.status === LaunchReadinessStatuses.NEEDS_REVIEW)) return LaunchReadinessStatuses.NEEDS_REVIEW;
  return LaunchReadinessStatuses.READY;
}

