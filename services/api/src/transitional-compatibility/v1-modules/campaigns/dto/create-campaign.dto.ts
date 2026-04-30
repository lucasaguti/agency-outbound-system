import { CampaignStatus, CampaignType, PersonalizationMode, Prisma } from "@repo/db";
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min
} from "class-validator";

export class CreateCampaignDto {
  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @IsString()
  clientProfileId?: string;

  @IsEnum(CampaignType)
  campaignType!: CampaignType;

  @IsOptional()
  @IsString()
  playbookId?: string;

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

  @IsString()
  @IsNotEmpty()
  campaignName!: string;

  @IsOptional()
  @IsEnum(CampaignStatus)
  status?: CampaignStatus;

  @IsOptional()
  @IsObject()
  icpDefinition?: Record<string, unknown>;

  @IsString()
  @IsNotEmpty()
  icpSummary!: string;

  @IsOptional()
  @IsObject()
  offerDefinitionSnapshot?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  geographyScope?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  sendingIdentityId?: string;

  @IsString()
  @IsNotEmpty()
  handoffType!: string;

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

export type CampaignJsonInput = Prisma.InputJsonValue | undefined;

