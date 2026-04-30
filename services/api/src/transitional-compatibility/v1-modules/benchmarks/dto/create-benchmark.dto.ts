import { IsNotEmpty, IsNumber, IsOptional, IsString, Max, Min } from "class-validator";

export class CreateBenchmarkDto {
  @IsString()
  @IsNotEmpty()
  playbookId!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  replyRateLow?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  replyRateHigh?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  positiveReplyRateLow?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  positiveReplyRateHigh?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  qualifiedReplyRateLow?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  qualifiedReplyRateHigh?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  expectedHandoffRateLow?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  expectedHandoffRateHigh?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  expectedDaysToSignal?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

