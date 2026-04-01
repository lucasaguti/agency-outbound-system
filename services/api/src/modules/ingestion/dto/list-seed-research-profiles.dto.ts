import { Type } from "class-transformer";
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Max, Min } from "class-validator";

export class ListSeedResearchProfilesDto {
  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @IsString()
  campaignId?: string;

  @IsOptional()
  @IsIn(["CREATED", "RESEARCH_PENDING", "RESEARCH_ENQUEUED", "RESEARCH_COMPLETED", "RESEARCH_FAILED", "BLOCKED"])
  status?: "CREATED" | "RESEARCH_PENDING" | "RESEARCH_ENQUEUED" | "RESEARCH_COMPLETED" | "RESEARCH_FAILED" | "BLOCKED";

  @IsOptional()
  @IsDateString()
  createdAfter?: string;

  @IsOptional()
  @IsDateString()
  createdBefore?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}

