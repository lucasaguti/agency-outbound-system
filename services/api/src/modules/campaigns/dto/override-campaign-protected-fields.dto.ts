import { IsArray, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class OverrideCampaignProtectedFieldsDto {
  @IsString()
  @IsNotEmpty()
  overrideReason!: string;

  @IsOptional()
  @IsString()
  reviewedBy?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  primaryTemplateIds?: string[];

  @IsOptional()
  icpDefinition?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  offerProfileId?: string;

  @IsOptional()
  @IsString()
  sequencePresetId?: string;

  @IsOptional()
  templateSet?: Record<string, unknown>;
}

