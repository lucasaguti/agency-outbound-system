import { IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString, Max, Min } from "class-validator";

export class UpdateLlmRuntimeSettingsDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsString()
  mode?: "disabled" | "mock" | "live";

  @IsOptional()
  @IsString()
  promptVersion?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  approvedPromptVersions?: string[];

  @IsOptional()
  @IsBoolean()
  accountAssistEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  contactAssistEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  forceReviewOnUncertainty?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxInFlight?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxAttempts?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  perHourRunCap?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  dailyBudgetUsd?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  dailyTokenBudget?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowlistClientIds?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowlistCampaignIds?: string[];

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  canaryPercent?: number;

  @IsOptional()
  @IsBoolean()
  freezeWrites?: boolean;
}

