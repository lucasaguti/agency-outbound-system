export type PoolSufficiencyStatus = "SUFFICIENT" | "BELOW_TARGET" | "DEPLETED";

export type ReplenishmentEligibilityStatus = "ELIGIBLE" | "INELIGIBLE" | "BLOCKED";

export type ReplenishmentSkipReason =
  | "NOT_APPLICABLE_LANE_A"
  | "CAMPAIGN_NOT_ACTIVE"
  | "CAMPAIGN_PAUSED"
  | "NO_DISCOVERY_CONFIG"
  | "OPENAI_NOT_CONFIGURED"
  | "OPENAI_WEB_SEARCH_DISABLED"
  | "TARGET_ALREADY_MET"
  | "NO_VALID_SENDING_SUBSTRATE";

export type ReplenishmentGeographyMode = "NO_PREFERENCE" | "TARGETED";

export type ReplenishmentCampaignContext = {
  campaignStatus: string | null | undefined;
  laneMode: "A" | "B" | "DUAL" | null | undefined;
  isPaused: boolean;
  replenishmentProfileEnabled: boolean;
  discoveryConfigPresent: boolean;
  openAiConfigured: boolean;
  openAiWebSearchEnabled: boolean;
  hasValidSendingSubstrate: boolean;
};

export type ReplenishmentEligibilityResult = {
  status: ReplenishmentEligibilityStatus;
  skipReason?: ReplenishmentSkipReason;
};

export function computeWeeklyRequiredCandidates(dailyDispatchTarget: number, activeDispatchDaysCount: number): number {
  return Math.max(0, Math.round(dailyDispatchTarget)) * Math.max(0, Math.round(activeDispatchDaysCount));
}

export function computeTargetPoolSize(weeklyRequiredCandidates: number, bufferPercent = 20): number {
  return Math.round(Math.max(0, weeklyRequiredCandidates) * (1 + Math.max(0, bufferPercent) / 100));
}

export function computeDeficit(targetPoolSize: number, readyCandidateCount: number): number {
  return Math.max(0, Math.max(0, targetPoolSize) - Math.max(0, readyCandidateCount));
}

export function computePoolSufficiencyStatus(
  readyCandidateCount: number,
  weeklyRequiredCandidates: number,
  targetPoolSize: number
): PoolSufficiencyStatus {
  const ready = Math.max(0, readyCandidateCount);
  const weekly = Math.max(0, weeklyRequiredCandidates);
  const target = Math.max(0, targetPoolSize);

  if (ready <= 0) return "DEPLETED";
  if (ready < target) return "BELOW_TARGET";
  if (target <= 0 && weekly > 0 && ready < weekly) return "BELOW_TARGET";
  return "SUFFICIENT";
}

export function evaluateReplenishmentEligibility(campaignContext: ReplenishmentCampaignContext): ReplenishmentEligibilityResult {
  if (campaignContext.laneMode === "A") {
    return { status: "INELIGIBLE", skipReason: "NOT_APPLICABLE_LANE_A" };
  }

  if (campaignContext.campaignStatus !== "ACTIVE") {
    return { status: "INELIGIBLE", skipReason: "CAMPAIGN_NOT_ACTIVE" };
  }

  if (campaignContext.isPaused) {
    return { status: "INELIGIBLE", skipReason: "CAMPAIGN_PAUSED" };
  }

  if (!campaignContext.replenishmentProfileEnabled) {
    return { status: "INELIGIBLE", skipReason: "CAMPAIGN_NOT_ACTIVE" };
  }

  if (!campaignContext.discoveryConfigPresent) {
    return { status: "BLOCKED", skipReason: "NO_DISCOVERY_CONFIG" };
  }

  if (!campaignContext.openAiConfigured) {
    return { status: "BLOCKED", skipReason: "OPENAI_NOT_CONFIGURED" };
  }

  if (!campaignContext.openAiWebSearchEnabled) {
    return { status: "BLOCKED", skipReason: "OPENAI_WEB_SEARCH_DISABLED" };
  }

  if (!campaignContext.hasValidSendingSubstrate) {
    return { status: "BLOCKED", skipReason: "NO_VALID_SENDING_SUBSTRATE" };
  }

  return { status: "ELIGIBLE" };
}

export function resolveReplenishmentGeographyConstraints<T extends object>(input: {
  geographyMode: ReplenishmentGeographyMode;
  targetedConstraints?: T | null;
}): T | null {
  if (input.geographyMode === "NO_PREFERENCE") return null;
  return input.targetedConstraints ?? null;
}

