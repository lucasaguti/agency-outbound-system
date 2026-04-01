import { Type } from "class-transformer";
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Max, Min } from "class-validator";

export class ListResearchRunsDto {
  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @IsString()
  campaignId?: string;

  @IsOptional()
  @IsString()
  seedResearchProfileId?: string;

  @IsOptional()
  @IsIn(["DISCOVERY", "SEED_GUIDED"])
  laneType?: "DISCOVERY" | "SEED_GUIDED";

  @IsOptional()
  @IsIn(["QUEUED", "RUNNING", "COMPLETED", "REVIEW_REQUIRED", "FAILED", "DISCARDED"])
  status?: "QUEUED" | "RUNNING" | "COMPLETED" | "REVIEW_REQUIRED" | "FAILED" | "DISCARDED";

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

