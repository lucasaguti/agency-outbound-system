import { Type } from "class-transformer";
import { ArrayMinSize, IsArray, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Min, ValidateNested } from "class-validator";
import { CampaignLaneMode, SubstrateCompletenessStatus } from "@repo/db";

export class CampaignTemplateAssignmentInputDto {
  @IsString()
  @IsNotEmpty()
  templateId!: string;

  @IsOptional()
  @IsString()
  sequenceStepId?: string;

  @IsInt()
  @Min(0)
  orderIndex!: number;
}

export class CampaignDispatchScheduleInputDto {
  @IsString()
  @IsNotEmpty()
  timezone!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  dispatchDays!: string[];

  @IsInt()
  @Min(1)
  dailyDispatchTarget!: number;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  sendWindowStart?: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  sendWindowEnd?: string;
}

export class UpsertCampaignDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEnum(CampaignLaneMode)
  laneMode!: CampaignLaneMode;

  @IsOptional()
  @IsString()
  playbookId?: string;

  @IsOptional()
  @IsString()
  offerId?: string;

  @IsOptional()
  @IsString()
  sequencePresetId?: string;

  @IsOptional()
  @IsString()
  geographicCoverageId?: string;

  @IsOptional()
  @IsString()
  sendingIdentityId?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CampaignDispatchScheduleInputDto)
  dispatchSchedule?: CampaignDispatchScheduleInputDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CampaignTemplateAssignmentInputDto)
  templateAssignments?: CampaignTemplateAssignmentInputDto[];
}

export class CampaignSubstrateCompletenessDto {
  @IsEnum(SubstrateCompletenessStatus)
  completenessStatus!: SubstrateCompletenessStatus;

  @IsArray()
  @IsString({ each: true })
  missingKeys!: string[];
}

