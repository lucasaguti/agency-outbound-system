import { IsNotEmpty, IsOptional, IsString } from "class-validator";

export class MergeAccountDto {
  @IsString()
  @IsNotEmpty()
  accountHypothesisId!: string;

  @IsString()
  @IsNotEmpty()
  canonicalAccountId!: string;

  @IsOptional()
  @IsString()
  decisionReason?: string;
}

