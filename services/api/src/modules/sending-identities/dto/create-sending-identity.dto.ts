import {
  ReputationStatus,
  SendingIdentityDomainType,
  SendingIdentityStatus,
  WarmupState
} from "@repo/db";
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min
} from "class-validator";

export class CreateSendingIdentityDto {
  @IsString()
  @IsNotEmpty()
  clientId!: string;

  @IsEnum(SendingIdentityDomainType)
  domainType!: SendingIdentityDomainType;

  @IsString()
  @IsNotEmpty()
  domainName!: string;

  @IsString()
  @IsNotEmpty()
  fromName!: string;

  @IsEmail()
  fromEmail!: string;

  @IsString()
  @IsNotEmpty()
  provider!: string;

  @IsOptional()
  @IsEnum(SendingIdentityStatus)
  status?: SendingIdentityStatus;

  @IsOptional()
  @IsBoolean()
  spfStatus?: boolean;

  @IsOptional()
  @IsBoolean()
  dkimStatus?: boolean;

  @IsOptional()
  @IsBoolean()
  dmarcStatus?: boolean;

  @IsOptional()
  @IsString()
  unsubscribeMode?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  complaintThreshold?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  bounceThreshold?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  dailySafeSendCap?: number;

  @IsOptional()
  @IsEnum(WarmupState)
  warmupState?: WarmupState;

  @IsOptional()
  @IsEnum(ReputationStatus)
  reputationStatus?: ReputationStatus;
}

