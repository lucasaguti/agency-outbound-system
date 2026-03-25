import { Type } from "class-transformer";
import { IngestionCandidateStatus } from "@repo/db";
import { IsEnum, IsInt, IsOptional, Max, Min } from "class-validator";

export class ListAccountCandidatesDto {
  @IsOptional()
  @IsEnum(IngestionCandidateStatus)
  status?: IngestionCandidateStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;
}

