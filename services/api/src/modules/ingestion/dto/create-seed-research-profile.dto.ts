import { Type } from "class-transformer";
import { IsBoolean, IsIn, IsNotEmpty, IsObject, IsOptional, IsString } from "class-validator";

export class CreateSeedResearchProfileDto {
  @IsString()
  @IsNotEmpty()
  clientId!: string;

  @IsOptional()
  @IsString()
  campaignId?: string;

  @IsOptional()
  @IsIn(["MOCK", "MANUAL", "IMPORT"])
  sourceType?: "MOCK" | "MANUAL" | "IMPORT";

  @IsOptional()
  @IsString()
  sourceLabel?: string;

  @IsOptional()
  @IsString()
  sourceRef?: string;

  @IsOptional()
  @IsString()
  usageRestrictionClass?: string;

  @IsOptional()
  @IsObject()
  seedPayload?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  normalizedSeed?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  autoLaunchResearch?: boolean;

  @IsOptional()
  @IsString()
  promptVersion?: string;

  @IsOptional()
  @IsString()
  toolPolicyVersion?: string;
}

