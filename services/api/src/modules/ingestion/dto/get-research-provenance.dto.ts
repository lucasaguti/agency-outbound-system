import { IsIn, IsString } from "class-validator";

export class GetResearchProvenanceDto {
  @IsString()
  @IsIn(["ACCOUNT_HYPOTHESIS", "CONTACT_HYPOTHESIS"])
  candidateType!: "ACCOUNT_HYPOTHESIS" | "CONTACT_HYPOTHESIS";

  @IsString()
  candidateId!: string;
}

