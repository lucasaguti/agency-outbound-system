import { IsOptional, IsString } from "class-validator";

export class ProvisionSendingIdentityDnsDto {
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

