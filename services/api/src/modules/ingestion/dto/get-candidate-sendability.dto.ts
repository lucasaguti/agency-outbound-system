import { IsIn, IsString } from "class-validator";

export class GetCandidateSendabilityDto {
  @IsIn(["ACCOUNT_HYPOTHESIS", "CONTACT_HYPOTHESIS"])
  candidateType!: "ACCOUNT_HYPOTHESIS" | "CONTACT_HYPOTHESIS";

  @IsString()
  candidateId!: string;
}

