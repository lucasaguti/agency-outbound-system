import { IsDateString, IsInt, IsOptional, Min } from "class-validator";

export class UpdateCampaignEvaluationWindowDto {
  @IsOptional()
  @IsDateString()
  endsAt?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  minimumSentThreshold?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  currentSentCount?: number;
}

