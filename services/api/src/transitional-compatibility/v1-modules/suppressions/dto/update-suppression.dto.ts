import { SuppressionReason } from "@repo/db";
import { Type } from "class-transformer";
import { IsBoolean, IsDate, IsEnum, IsOptional, IsString } from "class-validator";

export class UpdateSuppressionDto {
  @IsOptional()
  @IsEnum(SuppressionReason)
  reason?: SuppressionReason;

  @IsOptional()
  @IsBoolean()
  activeFlag?: boolean;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  cooldownEndsAt?: Date | null;

  @IsOptional()
  @IsString()
  sourceCampaignId?: string;

  @IsOptional()
  @IsString()
  sourceThreadId?: string;
}

