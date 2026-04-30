import { OfferStatus, OfferType, Prisma } from "@repo/db";
import { IsArray, IsEnum, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class CreateOfferProfileDto {
  @IsString()
  @IsNotEmpty()
  clientId!: string;

  @IsString()
  @IsNotEmpty()
  playbookId!: string;

  @IsString()
  @IsNotEmpty()
  offerName!: string;

  @IsOptional()
  @IsEnum(OfferStatus)
  status?: OfferStatus;

  @IsEnum(OfferType)
  offerType!: OfferType;

  @IsString()
  @IsNotEmpty()
  targetOutcome!: string;

  @IsOptional()
  @IsString()
  timeframe?: string;

  @IsString()
  @IsNotEmpty()
  mechanism!: string;

  @IsString()
  @IsNotEmpty()
  differentiator!: string;

  @IsString()
  @IsNotEmpty()
  primaryCta!: string;

  @IsString()
  @IsNotEmpty()
  primaryValueProposition!: string;

  @IsOptional()
  @IsString()
  riskReversalTerms?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  proofPoints?: string[];

  @IsOptional()
  @IsString()
  pricingModelSummary?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export type OfferProofPoints = Prisma.InputJsonValue | undefined;

