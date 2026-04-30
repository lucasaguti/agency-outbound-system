import { CampaignStatus, CampaignType, PersonalizationMode } from "@repo/db";
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  ValidateIf,
  Max,
  Min
} from "class-validator";

export class UpdateCampaignDto {
  @IsOptional()
  @ValidateIf((_obj, value) => value !== null)
  @IsString()
  clientId?: string | null;

  @IsOptional()
  @IsEnum(CampaignType)
  campaignType?: CampaignType;

  @IsOptional()
  @IsString()
  offerProfileId?: string;

  @IsOptional()
  @IsString()
  sequencePresetId?: string;

  @IsOptional()
  @IsBoolean()
  autoBindDefaults?: boolean;

  @IsOptional()
  @IsObject()
  advancedOverrides?: {
    clientProfileId?: string;
    playbookId?: string;
    offerProfileId?: string;
    sequencePresetId?: string;
    templateSet?: Record<string, unknown>;
    primaryTemplateIds?: string[];
  };

  @IsOptional()
  @IsString()
  campaignName?: string;

  @IsOptional()
  @IsEnum(CampaignStatus)
  status?: CampaignStatus;

  @IsOptional()
  @IsObject()
  icpDefinition?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  icpSummary?: string;

  @IsOptional()
  @IsObject()
  offerDefinitionSnapshot?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  geographyScope?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  sendingIdentityId?: string;

  @IsOptional()
  @IsString()
  handoffType?: string;

  @IsOptional()
  @IsEnum(PersonalizationMode)
  personalizationMode?: PersonalizationMode;

  @IsOptional()
  @IsObject()
  templateSet?: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  primaryTemplateIds?: string[];

  @IsOptional()
  @IsInt()
  @Min(1)
  dailySendCap?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(90)
  minimumEvaluationDays?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  minimumEvaluationSentCount?: number;

  @IsOptional()
  @IsString()
  launchHypothesis?: string;

  @IsOptional()
  @IsString()
  successMetricDefinition?: string;
}

