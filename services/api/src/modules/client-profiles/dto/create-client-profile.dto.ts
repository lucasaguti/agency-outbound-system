import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min
} from "class-validator";

const SEND_DAY_VALUES = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY"
] as const;

export class CreateClientProfileDto {
  @IsString()
  clientId!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  serviceGeographies?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  excludedGeographies?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  buyerRoleTargets?: string[];

  @IsOptional()
  @IsBoolean()
  activeFlag?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  replySlaMinutes?: number;

  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  @Matches(/^(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY)$/, { each: true })
  allowedSendDays?: (typeof SEND_DAY_VALUES)[number][];

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  allowedSendWindowStartLocal?: string;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  allowedSendWindowEndLocal?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  campaignFreezeDefaultDays?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  campaignFreezeDefaultMinSent?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxNewContactsPerDay?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxTouchesPerContact?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxActiveThreads?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxContactsPerAccountWindow?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  cooldownDaysNoReply?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  cooldownDaysClosedLost?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  cooldownDaysDisqualified?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  manualReviewThreshold?: number;
}

