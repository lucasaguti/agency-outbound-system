import { IsIn, IsOptional, IsString } from "class-validator";

export class HandoffResearchCandidateDto {
  @IsIn(["CONTACT_HYPOTHESIS"])
  candidateType!: "CONTACT_HYPOTHESIS";

  @IsString()
  candidateId!: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

