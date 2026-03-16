import { Type } from "class-transformer";
import { IsArray, IsNotEmpty, IsObject, IsOptional, IsString, ValidateNested } from "class-validator";

class IcpDefinitionInputDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  geographies?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  buyerRoles?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  accountTypes?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  industries?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  technologies?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  excludedKeywords?: string[];

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class CreateLeadQualificationDto {
  @IsString()
  @IsNotEmpty()
  campaignId!: string;

  @IsString()
  @IsNotEmpty()
  contactId!: string;

  @IsOptional()
  @Type(() => Number)
  @IsNotEmpty()
  confidenceScore?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => IcpDefinitionInputDto)
  icpDefinition?: IcpDefinitionInputDto;

  @IsOptional()
  @IsObject()
  sourceProvenance?: Record<string, unknown>;
}

