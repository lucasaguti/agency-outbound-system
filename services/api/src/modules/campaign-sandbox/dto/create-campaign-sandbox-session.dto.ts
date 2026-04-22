import { IsIn, IsOptional, IsString } from "class-validator";

const CAMPAIGN_SANDBOX_MODES = ["IMMEDIATE", "ACCELERATED", "STEP_THROUGH"] as const;
const CAMPAIGN_SANDBOX_LEAD_SOURCE_MODES = ["REAL_SAMPLE", "SYNTHETIC", "MANUAL_SELECTION", "MIXED"] as const;

export type CampaignSandboxModeValue = (typeof CAMPAIGN_SANDBOX_MODES)[number];
export type CampaignSandboxLeadSourceModeValue = (typeof CAMPAIGN_SANDBOX_LEAD_SOURCE_MODES)[number];

export class CreateCampaignSandboxSessionDto {
  @IsString()
  campaignId!: string;

  @IsIn(CAMPAIGN_SANDBOX_MODES)
  mode!: CampaignSandboxModeValue;

  @IsIn(CAMPAIGN_SANDBOX_LEAD_SOURCE_MODES)
  leadSourceMode!: CampaignSandboxLeadSourceModeValue;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  comparisonBaselineSessionId?: string;
}
