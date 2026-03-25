import { IsIn, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class ReviewContactCandidateDto {
  @IsIn(["approve", "reject", "mark_duplicate", "mark_invalid"])
  @IsNotEmpty()
  action!: "approve" | "reject" | "mark_duplicate" | "mark_invalid";

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsString()
  linkedContactId?: string;
}

