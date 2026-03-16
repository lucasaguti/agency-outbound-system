import { IsOptional, IsString } from "class-validator";

export class CreatePlaybookVersionDto {
  @IsString()
  playbookId!: string;

  @IsString()
  versionLabel!: string;

  @IsString()
  handoffType!: string;

  @IsOptional()
  qualificationRuleset?: Record<string, unknown>;

  @IsOptional()
  exclusionRuleset?: Record<string, unknown>;

  @IsOptional()
  sequenceRuleset?: Record<string, unknown>;

  @IsOptional()
  replyTaxonomy?: Record<string, unknown>;

  @IsOptional()
  reportingDefaults?: Record<string, unknown>;

  @IsOptional()
  copyQaRuleset?: Record<string, unknown>;

  @IsOptional()
  offerQaRuleset?: Record<string, unknown>;

  @IsOptional()
  icpQaRuleset?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  defaultSequencePresetId?: string;

  @IsOptional()
  @IsString()
  benchmarkProfileId?: string;
}

