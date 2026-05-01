export const LaunchReadinessGroupKeys = {
  ACCESS_AUTH_READY: "ACCESS_AUTH_READY",
  CAMPAIGN_SUBSTRATE_READY: "CAMPAIGN_SUBSTRATE_READY",
  LANE_INPUT_READY: "LANE_INPUT_READY",
  SENDING_IDENTITY_READY: "SENDING_IDENTITY_READY",
  LAUNCH_AUTHORITY_READY: "LAUNCH_AUTHORITY_READY"
} as const;

export type LaunchReadinessGroupKey = (typeof LaunchReadinessGroupKeys)[keyof typeof LaunchReadinessGroupKeys];

export const LaunchReadinessStatuses = {
  READY: "READY",
  BLOCKED: "BLOCKED",
  NEEDS_REVIEW: "NEEDS_REVIEW"
} as const;

export type LaunchReadinessStatus = (typeof LaunchReadinessStatuses)[keyof typeof LaunchReadinessStatuses];

export type ReadinessCheckResult = {
  groupKey: LaunchReadinessGroupKey;
  checkKey: string;
  status: LaunchReadinessStatus;
  message: string;
  details?: unknown;
  orderIndex: number;
};

export type CampaignLaneMode = "A" | "B" | "DUAL";

export type LaunchableCampaignStatus = "READY" | "APPROVED";

