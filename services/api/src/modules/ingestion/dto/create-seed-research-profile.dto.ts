import { IsNotEmpty, IsObject, IsOptional, IsString } from "class-validator";

export class CreateSeedResearchProfileDto {
  @IsString()
  @IsNotEmpty()
  clientId!: string;

  @IsOptional()
  @IsString()
  campaignId?: string;

  @IsOptional()
  @IsString()
  sourceLabel?: string;

  @IsOptional()
  @IsString()
  sourceRef?: string;

  @IsOptional()
  @IsObject()
  seedPayload?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  normalizedSeed?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  notes?: string;
}

