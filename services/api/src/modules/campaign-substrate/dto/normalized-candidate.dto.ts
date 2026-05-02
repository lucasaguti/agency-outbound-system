import { Type } from "class-transformer";
import { IsEnum, IsNumber, IsObject, IsOptional, IsString, Max, Min, ValidateIf } from "class-validator";
import { CandidateSourceLane } from "@repo/db";

export class NormalizedCandidateDto {
  @IsOptional()
  @IsString()
  organizationName?: string;

  @IsOptional()
  @IsString()
  organizationDomain?: string;

  @IsOptional()
  @IsString()
  organizationWebsite?: string;

  @IsOptional()
  @IsString()
  organizationGeography?: string;

  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @IsString()
  roleTitle?: string;

  @IsOptional()
  @IsString()
  @ValidateIf((obj: NormalizedCandidateDto) => Boolean(obj.workEmail))
  workEmail?: string;

  @IsOptional()
  @IsString()
  linkedInUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  confidenceScore?: number;

  @IsObject()
  qualityMetadataJson!: Record<string, unknown>;

  @IsObject()
  provenanceJson!: Record<string, unknown>;

  @IsEnum(CandidateSourceLane)
  laneSource!: CandidateSourceLane;

  @IsString()
  sourceRunId!: string;

  @IsOptional()
  @IsString()
  normalizationRunId?: string;
}

