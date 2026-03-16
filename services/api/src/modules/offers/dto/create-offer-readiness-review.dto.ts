import { OfferReadinessStatus } from "@repo/db";
import { IsBoolean, IsEnum, IsOptional, IsString } from "class-validator";

export class CreateOfferReadinessReviewDto {
  @IsOptional()
  @IsEnum(OfferReadinessStatus)
  reviewStatus?: OfferReadinessStatus;

  @IsOptional()
  @IsBoolean()
  specificOutcomePresent?: boolean;

  @IsOptional()
  @IsBoolean()
  timeframePresent?: boolean;

  @IsOptional()
  @IsBoolean()
  mechanismPresent?: boolean;

  @IsOptional()
  @IsBoolean()
  differentiatorPresent?: boolean;

  @IsOptional()
  @IsBoolean()
  riskReversalPresent?: boolean;

  @IsOptional()
  @IsBoolean()
  ctaLowFriction?: boolean;

  @IsOptional()
  @IsString()
  reviewNotes?: string;

  @IsOptional()
  @IsString()
  reviewedBy?: string;
}

