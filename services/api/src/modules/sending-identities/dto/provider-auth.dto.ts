import { IsOptional, IsString } from "class-validator";

export class SendGridProviderProvisionDto {
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

export class SendGridProviderSyncDto {
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

export class SendGridProviderLinkExistingDto {
  @IsString()
  providerExternalId!: string;

  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}
