import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from "class-validator";

export enum CandidateIdentificationRunLaneDto {
  LANE_A = "LANE_A",
  LANE_B = "LANE_B"
}

export class CreateCandidateIdentificationRunDto {
  @IsString()
  campaignId!: string;

  @IsEnum(CandidateIdentificationRunLaneDto)
  lane!: CandidateIdentificationRunLaneDto;

  @IsInt()
  @Min(1)
  @Max(10)
  requestedCandidateCount!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000000)
  tokenBudgetLimit?: number;
}

