import { IsBoolean, IsOptional, IsString } from "class-validator";

export class ProvisionSendingIdentityDnsDto {
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

export class VerifySendingIdentityDnsDto {
  @IsOptional()
  @IsString()
  idempotencyKey?: string;

  @IsOptional()
  @IsString()
  correlationId?: string;

  @IsOptional()
  @IsBoolean()
  force?: boolean;
}
