import { Type } from "class-transformer";
import { IsArray, IsNotEmpty, IsNumber, IsObject, IsOptional, IsString, Max, Min, ValidateNested } from "class-validator";

class AccountHypothesisInputDto {
  @IsString()
  @IsNotEmpty()
  accountName!: string;

  @IsOptional()
  @IsString()
  websiteOrDomain?: string;

  @IsOptional()
  @IsString()
  geography?: string;

  @IsOptional()
  @IsString()
  accountType?: string;

  @IsOptional()
  @IsString()
  industrySegment?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence?: number;

  @IsOptional()
  @IsObject()
  evidenceBundle?: Record<string, unknown>;
}

class ContactHypothesisInputDto {
  @IsString()
  @IsNotEmpty()
  firstName!: string;

  @IsOptional()
  @IsString()
  lastName?: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence?: number;

  @IsOptional()
  @IsString()
  accountHypothesisRef?: string;

  @IsOptional()
  @IsObject()
  evidenceBundle?: Record<string, unknown>;
}

class GeographyAssessmentInputDto {
  @IsString()
  @IsNotEmpty()
  targetType!: string;

  @IsOptional()
  @IsString()
  targetRef?: string;

  @IsOptional()
  @IsString()
  geographyInput?: string;

  @IsOptional()
  @IsString()
  rationale?: string;

  @IsOptional()
  @IsObject()
  evidenceBundle?: Record<string, unknown>;
}

export class CreateResearchDiscoveryRunDto {
  @IsString()
  @IsNotEmpty()
  clientId!: string;

  @IsOptional()
  @IsString()
  campaignId?: string;

  @IsOptional()
  @IsObject()
  querySpec?: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AccountHypothesisInputDto)
  accountHypotheses?: AccountHypothesisInputDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ContactHypothesisInputDto)
  contactHypotheses?: ContactHypothesisInputDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GeographyAssessmentInputDto)
  geographyAssessments?: GeographyAssessmentInputDto[];
}

