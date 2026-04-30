import { QualificationResult } from "@repo/db";
import { IsEnum, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class ReviewLeadQualificationDto {
  @IsEnum(QualificationResult)
  qualificationResult!: QualificationResult;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  reviewReason?: string;
}

