-- Step 34: Weekly report async worker execution and evidence closure

CREATE TYPE "WeeklyReportGenerationSource" AS ENUM (
  'SCHEDULER',
  'MANUAL',
  'REPLAY'
);

ALTER TABLE "WeeklyReport"
  ADD COLUMN "generationSource" "WeeklyReportGenerationSource" NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN "correlationId" TEXT,
  ADD COLUMN "scheduledWindowStart" TIMESTAMP(3),
  ADD COLUMN "scheduledWindowEnd" TIMESTAMP(3),
  ADD COLUMN "retryAttempt" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "generationMetadata" JSONB;

CREATE INDEX "WeeklyReport_generationSource_generatedAt_idx"
  ON "WeeklyReport"("generationSource", "generatedAt");

CREATE TABLE "WeeklyReportGenerationLock" (
  "id" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "reportingPeriodStart" TIMESTAMP(3) NOT NULL,
  "reportingPeriodEnd" TIMESTAMP(3) NOT NULL,
  "generationSource" "WeeklyReportGenerationSource" NOT NULL,
  "correlationId" TEXT,
  "reportId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "WeeklyReportGenerationLock_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WeeklyReportGenerationLock_clientId_reportingPeriodStart_reportingP_key"
  ON "WeeklyReportGenerationLock"("clientId", "reportingPeriodStart", "reportingPeriodEnd", "generationSource");

CREATE INDEX "WeeklyReportGenerationLock_createdAt_idx"
  ON "WeeklyReportGenerationLock"("createdAt");

