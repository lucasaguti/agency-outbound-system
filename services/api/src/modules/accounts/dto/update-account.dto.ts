import { FitStatus } from "@repo/db";
import { Type } from "class-transformer";
import { IsBoolean, IsEnum, IsInt, IsObject, IsOptional, IsString } from "class-validator";

export class UpdateAccountDto {
  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @IsString()
  initialCampaignId?: string;

  @IsOptional()
  @IsString()
  accountName?: string;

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
  @IsEnum(FitStatus)
  fitStatus?: FitStatus;

  @IsOptional()
  @IsObject()
  sourceProvenance?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  highValueAccountFlag?: boolean;

  @IsOptional()
  @IsObject()
  triggerContext?: Record<string, unknown>;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  accountPriorityScore?: number;
}

