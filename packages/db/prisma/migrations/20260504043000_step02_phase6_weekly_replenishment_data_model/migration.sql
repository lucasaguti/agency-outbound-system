-- Phase 6 Step 02 additive migration: weekly replenishment data model

DO $$ BEGIN
  ALTER TYPE "BackgroundJobType" ADD VALUE IF NOT EXISTS 'WEEKLY_REPLENISHMENT';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "WeeklyReplenishmentStatus" AS ENUM ('QUEUED','RUNNING','SUCCEEDED','FAILED','SKIPPED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ReplenishmentSkipReason" AS ENUM (
    'NOT_APPLICABLE_LANE_A',
    'CAMPAIGN_NOT_ACTIVE',
    'CAMPAIGN_PAUSED',
    'NO_DISCOVERY_CONFIG',
    'OPENAI_NOT_CONFIGURED',
    'OPENAI_WEB_SEARCH_DISABLED',
    'TARGET_ALREADY_MET',
    'NO_VALID_SENDING_SUBSTRATE'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ReplenishmentEligibilityStatus" AS ENUM ('ELIGIBLE','INELIGIBLE','BLOCKED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "CandidatePoolPopulationType" AS ENUM ('LAUNCH','WEEKLY_REPLENISHMENT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "CandidatePoolPopulationRecord"
  ADD COLUMN IF NOT EXISTS "populationType" "CandidatePoolPopulationType" NOT NULL DEFAULT 'LAUNCH';

CREATE TABLE IF NOT EXISTS "CampaignReplenishmentProfile" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL,
  "isEnabled" BOOLEAN NOT NULL DEFAULT true,
  "applicableLaneSource" "CandidateSourceLane" NOT NULL DEFAULT 'B',
  "timezoneSnapshot" TEXT NOT NULL,
  "weeklyAnchorDay" TEXT NOT NULL DEFAULT 'MONDAY',
  "weeklyAnchorTime" TEXT NOT NULL DEFAULT '00:05',
  "dailyDispatchTargetSnapshot" INTEGER NOT NULL,
  "activeDispatchDaysCountSnapshot" INTEGER NOT NULL,
  "weeklyRequiredCandidates" INTEGER NOT NULL,
  "bufferPercent" INTEGER NOT NULL DEFAULT 20,
  "targetPoolSize" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE IF NOT EXISTS "WeeklyReplenishmentEvaluation" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL,
  "campaignReplenishmentProfileId" TEXT NOT NULL,
  "weekStartAt" TIMESTAMP(3) NOT NULL,
  "weekEndAt" TIMESTAMP(3) NOT NULL,
  "evaluationAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "eligibilityStatus" "ReplenishmentEligibilityStatus" NOT NULL,
  "skipReason" "ReplenishmentSkipReason",
  "readyCandidateCountSnapshot" INTEGER NOT NULL,
  "weeklyRequiredCandidatesSnapshot" INTEGER NOT NULL,
  "targetPoolSizeSnapshot" INTEGER NOT NULL,
  "deficitCount" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "WeeklyReplenishmentRun" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL,
  "campaignReplenishmentProfileId" TEXT NOT NULL,
  "weeklyReplenishmentEvaluationId" TEXT NOT NULL,
  "status" "WeeklyReplenishmentStatus" NOT NULL DEFAULT 'QUEUED',
  "skipReason" "ReplenishmentSkipReason",
  "requestedCandidateCount" INTEGER NOT NULL,
  "insertedCount" INTEGER NOT NULL DEFAULT 0,
  "rejectedCount" INTEGER NOT NULL DEFAULT 0,
  "suppressedCount" INTEGER NOT NULL DEFAULT 0,
  "laneBSourceRunId" TEXT,
  "laneBNormalizationRunId" TEXT,
  "populationRecordId" TEXT,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "failureReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "CampaignPoolSufficiencySnapshot" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL,
  "readyCandidateCount" INTEGER NOT NULL,
  "weeklyRequiredCandidates" INTEGER NOT NULL,
  "targetPoolSize" INTEGER NOT NULL,
  "deficitCount" INTEGER NOT NULL,
  "sufficiencyStatus" TEXT NOT NULL,
  "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "CampaignReplenishmentProfile_campaignId_key"
  ON "CampaignReplenishmentProfile"("campaignId");

CREATE UNIQUE INDEX IF NOT EXISTS "WeeklyReplenishmentEvaluation_campaignId_campaignReplenishmentProfileId_weekStartAt_key"
  ON "WeeklyReplenishmentEvaluation"("campaignId", "campaignReplenishmentProfileId", "weekStartAt");

CREATE INDEX IF NOT EXISTS "CampaignReplenishmentProfile_campaignId_idx"
  ON "CampaignReplenishmentProfile"("campaignId");

CREATE INDEX IF NOT EXISTS "CampaignReplenishmentProfile_isEnabled_updatedAt_idx"
  ON "CampaignReplenishmentProfile"("isEnabled", "updatedAt");

CREATE INDEX IF NOT EXISTS "WeeklyReplenishmentEvaluation_campaignId_weekStartAt_idx"
  ON "WeeklyReplenishmentEvaluation"("campaignId", "weekStartAt");

CREATE INDEX IF NOT EXISTS "WeeklyReplenishmentEvaluation_campaignReplenishmentProfileId_createdAt_idx"
  ON "WeeklyReplenishmentEvaluation"("campaignReplenishmentProfileId", "createdAt");

CREATE INDEX IF NOT EXISTS "WeeklyReplenishmentRun_campaignId_status_createdAt_idx"
  ON "WeeklyReplenishmentRun"("campaignId", "status", "createdAt");

CREATE INDEX IF NOT EXISTS "WeeklyReplenishmentRun_campaignReplenishmentProfileId_createdAt_idx"
  ON "WeeklyReplenishmentRun"("campaignReplenishmentProfileId", "createdAt");

CREATE INDEX IF NOT EXISTS "WeeklyReplenishmentRun_weeklyReplenishmentEvaluationId_idx"
  ON "WeeklyReplenishmentRun"("weeklyReplenishmentEvaluationId");

CREATE INDEX IF NOT EXISTS "WeeklyReplenishmentRun_laneBSourceRunId_idx"
  ON "WeeklyReplenishmentRun"("laneBSourceRunId");

CREATE INDEX IF NOT EXISTS "WeeklyReplenishmentRun_laneBNormalizationRunId_idx"
  ON "WeeklyReplenishmentRun"("laneBNormalizationRunId");

CREATE INDEX IF NOT EXISTS "WeeklyReplenishmentRun_populationRecordId_idx"
  ON "WeeklyReplenishmentRun"("populationRecordId");

CREATE INDEX IF NOT EXISTS "CampaignPoolSufficiencySnapshot_campaignId_computedAt_idx"
  ON "CampaignPoolSufficiencySnapshot"("campaignId", "computedAt");

ALTER TABLE "CampaignReplenishmentProfile"
  ADD CONSTRAINT "CampaignReplenishmentProfile_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WeeklyReplenishmentEvaluation"
  ADD CONSTRAINT "WeeklyReplenishmentEvaluation_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WeeklyReplenishmentEvaluation"
  ADD CONSTRAINT "WeeklyReplenishmentEvaluation_campaignReplenishmentProfileId_fkey"
  FOREIGN KEY ("campaignReplenishmentProfileId") REFERENCES "CampaignReplenishmentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WeeklyReplenishmentRun"
  ADD CONSTRAINT "WeeklyReplenishmentRun_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WeeklyReplenishmentRun"
  ADD CONSTRAINT "WeeklyReplenishmentRun_campaignReplenishmentProfileId_fkey"
  FOREIGN KEY ("campaignReplenishmentProfileId") REFERENCES "CampaignReplenishmentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WeeklyReplenishmentRun"
  ADD CONSTRAINT "WeeklyReplenishmentRun_weeklyReplenishmentEvaluationId_fkey"
  FOREIGN KEY ("weeklyReplenishmentEvaluationId") REFERENCES "WeeklyReplenishmentEvaluation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WeeklyReplenishmentRun"
  ADD CONSTRAINT "WeeklyReplenishmentRun_laneBSourceRunId_fkey"
  FOREIGN KEY ("laneBSourceRunId") REFERENCES "CandidateSourceRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "WeeklyReplenishmentRun"
  ADD CONSTRAINT "WeeklyReplenishmentRun_laneBNormalizationRunId_fkey"
  FOREIGN KEY ("laneBNormalizationRunId") REFERENCES "CandidateNormalizationRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "WeeklyReplenishmentRun"
  ADD CONSTRAINT "WeeklyReplenishmentRun_populationRecordId_fkey"
  FOREIGN KEY ("populationRecordId") REFERENCES "CandidatePoolPopulationRecord"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CampaignPoolSufficiencySnapshot"
  ADD CONSTRAINT "CampaignPoolSufficiencySnapshot_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
