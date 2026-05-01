import { IsBoolean, IsEmail, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Min, ValidateIf } from "class-validator";
import { GeographyMode, SendingIdentityStatus, TemplateChannel } from "@repo/db";

export class UpsertPlaybookDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @ValidateIf((_obj, value) => value !== null)
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpsertOfferDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @ValidateIf((_obj, value) => value !== null)
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpsertTemplateDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsEnum(TemplateChannel)
  channel?: TemplateChannel;

  @IsString()
  @IsNotEmpty()
  subjectTemplate!: string;

  @IsString()
  @IsNotEmpty()
  bodyTemplate!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpsertGeographicCoverageDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEnum(GeographyMode)
  mode!: GeographyMode;

  @IsOptional()
  @ValidateIf((_obj, value) => value !== null)
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpsertSendingIdentityDto {
  @IsString()
  @IsNotEmpty()
  label!: string;

  @IsString()
  @IsNotEmpty()
  fromName!: string;

  @IsEmail()
  fromEmail!: string;

  @IsOptional()
  @ValidateIf((_obj, value) => value !== null)
  @IsEmail()
  replyToEmail?: string | null;

  @IsOptional()
  @IsEnum(SendingIdentityStatus)
  status?: SendingIdentityStatus;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsOptional()
  @IsBoolean()
  isVerified?: boolean;

  @IsOptional()
  @ValidateIf((_obj, value) => value !== null)
  @IsString()
  verificationNotes?: string | null;
}

export class UpdateSendingIdentityFlagsDto {
  @IsOptional()
  @IsEnum(SendingIdentityStatus)
  status?: SendingIdentityStatus;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsOptional()
  @IsBoolean()
  isVerified?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  defaultPriority?: number;
}

