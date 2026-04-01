-- Step 39: Seed profile generation and Lane A research execution

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'SeedResearchSourceType'
  ) THEN
    CREATE TYPE "SeedResearchSourceType" AS ENUM ('MOCK', 'MANUAL', 'IMPORT');
  END IF;
END $$;

ALTER TABLE "SeedResearchProfile"
  ADD COLUMN IF NOT EXISTS "sourceType" "SeedResearchSourceType" NOT NULL DEFAULT 'MOCK',
  ADD COLUMN IF NOT EXISTS "usageRestrictionClass" TEXT,
  ADD COLUMN IF NOT EXISTS "autoLaunchResearch" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "ResearchRun"
  ADD COLUMN IF NOT EXISTS "idempotencyFingerprint" TEXT,
  ADD COLUMN IF NOT EXISTS "rerunKind" TEXT,
  ADD COLUMN IF NOT EXISTS "rerunReason" TEXT,
  ADD COLUMN IF NOT EXISTS "forceRerun" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "inFlightGroupKey" TEXT,
  ADD COLUMN IF NOT EXISTS "provider" TEXT,
  ADD COLUMN IF NOT EXISTS "modelName" TEXT,
  ADD COLUMN IF NOT EXISTS "requestId" TEXT,
  ADD COLUMN IF NOT EXISTS "workerJobId" TEXT,
  ADD COLUMN IF NOT EXISTS "promptVersion" TEXT,
  ADD COLUMN IF NOT EXISTS "toolPolicyVersion" TEXT,
  ADD COLUMN IF NOT EXISTS "durationMs" INTEGER,
  ADD COLUMN IF NOT EXISTS "attemptCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "lastError" TEXT,
  ADD COLUMN IF NOT EXISTS "reviewRecommendation" TEXT;

CREATE INDEX IF NOT EXISTS "ResearchRun_idempotencyFingerprint_status_idx"
  ON "ResearchRun"("idempotencyFingerprint", "status");

CREATE INDEX IF NOT EXISTS "ResearchRun_inFlightGroupKey_status_idx"
  ON "ResearchRun"("inFlightGroupKey", "status");

