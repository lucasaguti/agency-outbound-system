import { Type } from "class-transformer";
import { ContactDiscoveryRunStatus } from "@repo/db";
import { IsDateString, IsEnum, IsInt, IsOptional, IsString, Max, Min } from "class-validator";

export class ListContactDiscoveryRunsDto {
  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @IsString()
  campaignId?: string;

  @IsOptional()
  @IsEnum(ContactDiscoveryRunStatus)
  status?: ContactDiscoveryRunStatus;

  @IsOptional()
  @IsDateString()
  startedAfter?: string;

  @IsOptional()
  @IsDateString()
  startedBefore?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}

