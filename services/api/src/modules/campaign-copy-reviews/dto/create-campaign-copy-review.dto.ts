import { CopyReviewStatus } from "@repo/db";
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min
} from "class-validator";

export class CreateCampaignCopyReviewDto {
  @IsString()
  @IsNotEmpty()
  campaignId!: string;

  @IsOptional()
  @IsString()
  templateId?: string;

  @IsEnum(CopyReviewStatus)
  reviewStatus!: CopyReviewStatus;

  @IsOptional()
  @IsInt()
  @Min(0)
  wordCount?: number;

  @IsOptional()
  @IsBoolean()
  subjectLowercaseFlag?: boolean;

  @IsOptional()
  @IsBoolean()
  singleIdeaFlag?: boolean;

  @IsOptional()
  @IsBoolean()
  questionCtaFlag?: boolean;

  @IsOptional()
  @IsBoolean()
  genericOpeningFlag?: boolean;

  @IsOptional()
  @IsBoolean()
  multiValuePropFlag?: boolean;

  @IsOptional()
  @IsBoolean()
  lengthWarningFlag?: boolean;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  reviewedBy?: string;
}

