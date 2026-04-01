import { IsBoolean, IsIn, IsOptional, IsString } from "class-validator";

export class RerunCandidateGeographyDto {
  @IsIn(["ACCOUNT_HYPOTHESIS", "CONTACT_HYPOTHESIS"])
  candidateType!: "ACCOUNT_HYPOTHESIS" | "CONTACT_HYPOTHESIS";

  @IsString()
  candidateId!: string;

  @IsOptional()
  @IsBoolean()
  forceLlm?: boolean;

  @IsOptional()
  @IsString()
  reason?: string;
}

