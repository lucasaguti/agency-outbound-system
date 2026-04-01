import { IsNotEmpty, IsOptional, IsString } from "class-validator";

export class MergeContactDto {
  @IsString()
  @IsNotEmpty()
  contactHypothesisId!: string;

  @IsString()
  @IsNotEmpty()
  canonicalContactId!: string;

  @IsOptional()
  @IsString()
  decisionReason?: string;
}

