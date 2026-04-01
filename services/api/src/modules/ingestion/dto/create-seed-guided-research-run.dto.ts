import { Type } from "class-transformer";
import { IsArray, IsBoolean, IsNotEmpty, IsNumber, IsObject, IsOptional, IsString, Max, Min, ValidateNested } from "class-validator";

class SeedRunAccountHypothesisInputDto {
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

class SeedRunContactHypothesisInputDto {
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

class SeedRunGeographyAssessmentInputDto {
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

export class CreateSeedGuidedResearchRunDto {
  @IsString()
  @IsNotEmpty()
  clientId!: string;

  @IsOptional()
  @IsString()
  campaignId?: string;

  @IsString()
  @IsNotEmpty()
  seedResearchProfileId!: string;

  @IsOptional()
  @IsString()
  rerunReason?: string;

  @IsOptional()
  @IsString()
  rerunKind?: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  forceRerun?: boolean;

  @IsOptional()
  @IsString()
  promptVersion?: string;

  @IsOptional()
  @IsString()
  toolPolicyVersion?: string;

  @IsOptional()
  @IsObject()
  querySpec?: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SeedRunAccountHypothesisInputDto)
  accountHypotheses?: SeedRunAccountHypothesisInputDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SeedRunContactHypothesisInputDto)
  contactHypotheses?: SeedRunContactHypothesisInputDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SeedRunGeographyAssessmentInputDto)
  geographyAssessments?: SeedRunGeographyAssessmentInputDto[];
}

