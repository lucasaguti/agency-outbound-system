import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, Min } from "class-validator";

export class CreateLeadPoolSnapshotDto {
  @IsString()
  campaignId!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  estimatedTotalAccountsInScope?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  warningRemainingThreshold?: number;
}

