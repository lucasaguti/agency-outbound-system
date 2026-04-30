import { IsArray, IsOptional, IsString, Matches } from "class-validator";

export class EnrollSequenceContactDto {
  @IsString()
  campaignId!: string;

  @IsString()
  contactId!: string;

  @IsString()
  sendingIdentityId!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedSendDays?: string[];

  @IsOptional()
  @Matches(/^\d{2}:\d{2}$/)
  sendWindowLocalStart?: string;

  @IsOptional()
  @Matches(/^\d{2}:\d{2}$/)
  sendWindowLocalEnd?: string;

  @IsOptional()
  @IsString()
  recipientTimezone?: string;
}

