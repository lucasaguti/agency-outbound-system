import { SuppressionReason, SuppressionScope } from "@repo/db";
import { Type } from "class-transformer";
import { IsDate, IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class CreateSuppressionDto {
  @IsEnum(SuppressionScope)
  scope!: SuppressionScope;

  @IsEnum(SuppressionReason)
  reason!: SuppressionReason;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  clientId?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  campaignId?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  contactId?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  cooldownEndsAt?: Date;

  @IsOptional()
  @IsString()
  sourceCampaignId?: string;

  @IsOptional()
  @IsString()
  sourceThreadId?: string;
}

