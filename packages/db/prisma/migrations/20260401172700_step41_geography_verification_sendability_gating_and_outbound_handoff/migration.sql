DO $$
BEGIN
  ALTER TYPE "GeographyAssessmentStatus" ADD VALUE IF NOT EXISTS 'UNCHECKED';
  ALTER TYPE "GeographyAssessmentStatus" ADD VALUE IF NOT EXISTS 'GEO_VERIFIED_DETERMINISTIC';
  ALTER TYPE "GeographyAssessmentStatus" ADD VALUE IF NOT EXISTS 'GEO_VERIFIED_LLM';
  ALTER TYPE "GeographyAssessmentStatus" ADD VALUE IF NOT EXISTS 'GEO_REVIEW_REQUIRED';
  ALTER TYPE "GeographyAssessmentStatus" ADD VALUE IF NOT EXISTS 'GEO_FAILED';
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "GeographyVerificationMode" AS ENUM ('DETERMINISTIC', 'LLM');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Campaign"
  ADD COLUMN IF NOT EXISTS "geographyVerificationThreshold" DOUBLE PRECISION NOT NULL DEFAULT 0.85;

ALTER TABLE "AccountHypothesis"
  ADD COLUMN IF NOT EXISTS "sendabilityBlockers" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "sendabilityDecision" JSONB,
  ADD COLUMN IF NOT EXISTS "sendabilityEvaluatedAt" TIMESTAMP(3);

ALTER TABLE "ContactHypothesis"
  ADD COLUMN IF NOT EXISTS "sendabilityBlockers" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "sendabilityDecision" JSONB,
  ADD COLUMN IF NOT EXISTS "sendabilityEvaluatedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "handoffStatus" TEXT,
  ADD COLUMN IF NOT EXISTS "handoffEligibleAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "handoffAttemptedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "handoffBlockedReason" TEXT;

ALTER TABLE "GeographyAssessment"
  ADD COLUMN IF NOT EXISTS "accountHypothesisId" TEXT,
  ADD COLUMN IF NOT EXISTS "contactHypothesisId" TEXT,
  ADD COLUMN IF NOT EXISTS "targetGeographyType" TEXT,
  ADD COLUMN IF NOT EXISTS "targetGeographyValue" JSONB,
  ADD COLUMN IF NOT EXISTS "verificationMode" "GeographyVerificationMode" NOT NULL DEFAULT 'DETERMINISTIC',
  ADD COLUMN IF NOT EXISTS "score" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "thresholdUsed" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "reasonSummary" TEXT,
  ADD COLUMN IF NOT EXISTS "evidenceIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "conflictingSignals" TEXT[] DEFAULT ARRAY[]::TEXT[];

DO $$
BEGIN
  ALTER TABLE "GeographyAssessment"
    ADD CONSTRAINT "GeographyAssessment_accountHypothesisId_fkey"
    FOREIGN KEY ("accountHypothesisId") REFERENCES "AccountHypothesis"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE "GeographyAssessment"
    ADD CONSTRAINT "GeographyAssessment_contactHypothesisId_fkey"
    FOREIGN KEY ("contactHypothesisId") REFERENCES "ContactHypothesis"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "GeographyAssessment_accountHypothesisId_idx" ON "GeographyAssessment"("accountHypothesisId");
CREATE INDEX IF NOT EXISTS "GeographyAssessment_contactHypothesisId_idx" ON "GeographyAssessment"("contactHypothesisId");

