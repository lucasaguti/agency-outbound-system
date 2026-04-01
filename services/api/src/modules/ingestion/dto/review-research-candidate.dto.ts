import { IsIn, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class ReviewResearchCandidateDto {
  @IsString()
  @IsIn(["ACCOUNT_HYPOTHESIS", "CONTACT_HYPOTHESIS"])
  candidateType!: "ACCOUNT_HYPOTHESIS" | "CONTACT_HYPOTHESIS";

  @IsString()
  @IsNotEmpty()
  candidateId!: string;

  @IsString()
  @IsIn(["approve", "reject"])
  action!: "approve" | "reject";

  @IsOptional()
  @IsString()
  reason?: string;
}

