import { Type } from "class-transformer";
import { ContactCandidateStatus, ContactVerificationStatus } from "@repo/db";
import { IsEnum, IsInt, IsOptional, Max, Min } from "class-validator";

export class ListContactCandidatesDto {
  @IsOptional()
  @IsEnum(ContactCandidateStatus)
  status?: ContactCandidateStatus;

  @IsOptional()
  @IsEnum(ContactVerificationStatus)
  emailVerificationStatus?: ContactVerificationStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;
}

