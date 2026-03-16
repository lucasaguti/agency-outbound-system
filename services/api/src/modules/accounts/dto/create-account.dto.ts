import { FitStatus } from "@repo/db";
import { Type } from "class-transformer";
import { IsBoolean, IsEnum, IsInt, IsNotEmpty, IsObject, IsOptional, IsString } from "class-validator";

export class CreateAccountDto {
  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @IsString()
  initialCampaignId?: string;

  @IsString()
  @IsNotEmpty()
  accountName!: string;

  @IsOptional()
  @IsString()
  websiteOrDomain?: string;

  @IsString()
  @IsNotEmpty()
  geography!: string;

  @IsString()
  @IsNotEmpty()
  accountType!: string;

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

