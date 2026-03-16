import { ContactSendableStatus, PersonalizationMode } from "@repo/db";
import { Type } from "class-transformer";
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min
} from "class-validator";

export class CreateContactDto {
  @IsOptional()
  @IsString()
  clientId?: string;

  @IsString()
  @IsNotEmpty()
  accountId!: string;

  @IsString()
  @IsNotEmpty()
  firstName!: string;

  @IsOptional()
  @IsString()
  lastName?: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  buyerRoleClassification!: string;

  @IsOptional()
  @IsString()
  location!: string;

  @IsOptional()
  @IsObject()
  sourceProvenance?: Record<string, unknown>;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  confidenceScore?: number;

  @IsOptional()
  @IsEnum(ContactSendableStatus)
  sendableStatus?: ContactSendableStatus;

  @IsOptional()
  @IsEnum(PersonalizationMode)
  personalizationModeRequired?: PersonalizationMode;

  @IsOptional()
  @IsBoolean()
  highValueContactFlag?: boolean;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  linkedinUrl?: string;

  @IsOptional()
  @IsString()
  personalizationNotes?: string;
}

