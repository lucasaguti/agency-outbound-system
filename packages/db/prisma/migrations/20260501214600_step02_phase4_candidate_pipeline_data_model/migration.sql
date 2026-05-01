-- Phase 4 Step 02: candidate pipeline data model (additive)

-- Enums
CREATE TYPE "CandidateSourceLane" AS ENUM ('A', 'B');
CREATE TYPE "SourceRunType" AS ENUM ('LAUNCH', 'TEST', 'WEEKLY_REPLENISHMENT');
CREATE TYPE "SourceRunStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'PARTIAL');
CREATE TYPE "CandidatePoolStatus" AS ENUM ('PENDING', 'READY', 'REJECTED', 'SUPPRESSED', 'DISPATCHED', 'REPLIED');

-- CandidateSourceRun
CREATE TABLE "CandidateSourceRun" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "sourceLane" "CandidateSourceLane" NOT NULL,
  "runType" "SourceRunType" NOT NULL DEFAULT 'LAUNCH',
  "status" "SourceRunStatus" NOT NULL DEFAULT 'QUEUED',
  "initiatedByUserId" TEXT,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "inputCount" INTEGER NOT NULL DEFAULT 0,
  "outputCount" INTEGER NOT NULL DEFAULT 0,
  "errorSummary" TEXT,
  "diagnosticsJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CandidateSourceRun_pkey" PRIMARY KEY ("id")
);

-- CandidateNormalizationRun
CREATE TABLE "CandidateNormalizationRun" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "candidateSourceRunId" TEXT NOT NULL,
  "status" "SourceRunStatus" NOT NULL DEFAULT 'QUEUED',
  "totalInputs" INTEGER NOT NULL DEFAULT 0,
  "normalizedCount" INTEGER NOT NULL DEFAULT 0,
  "rejectedCount" INTEGER NOT NULL DEFAULT 0,
  "diagnosticsJson" JSONB,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CandidateNormalizationRun_pkey" PRIMARY KEY ("id")
);

-- RawCandidateInput
CREATE TABLE "RawCandidateInput" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "candidateSourceRunId" TEXT NOT NULL,
  "sourceLane" "CandidateSourceLane" NOT NULL,
  "sourceRef" TEXT,
  "payloadJson" JSONB NOT NULL,
  "dedupeFingerprint" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RawCandidateInput_pkey" PRIMARY KEY ("id")
);

-- OutboundCandidate
CREATE TABLE "OutboundCandidate" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "candidateSourceRunId" TEXT,
  "candidateNormalizationRunId" TEXT,
  "sourceLane" "CandidateSourceLane" NOT NULL,
  "status" "CandidatePoolStatus" NOT NULL DEFAULT 'PENDING',
  "dedupeFingerprint" TEXT NOT NULL,
  "accountName" TEXT,
  "websiteOrDomain" TEXT,
  "firstName" TEXT,
  "lastName" TEXT,
  "title" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "location" TEXT,
  "normalizedPayloadJson" JSONB,
  "provenanceJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OutboundCandidate_pkey" PRIMARY KEY ("id")
);

-- CandidateDedupeDecision
CREATE TABLE "CandidateDedupeDecision" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "candidateSourceRunId" TEXT NOT NULL,
  "sourceLane" "CandidateSourceLane" NOT NULL,
  "dedupeFingerprint" TEXT NOT NULL,
  "decision" TEXT NOT NULL,
  "reasonCode" TEXT,
  "winningCandidateId" TEXT,
  "decisionDetailsJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CandidateDedupeDecision_pkey" PRIMARY KEY ("id")
);

-- CandidatePoolPopulationRecord
CREATE TABLE "CandidatePoolPopulationRecord" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "campaignLaunchRecordId" TEXT,
  "candidateSourceRunId" TEXT,
  "insertedCount" INTEGER NOT NULL DEFAULT 0,
  "rejectedCount" INTEGER NOT NULL DEFAULT 0,
  "suppressedCount" INTEGER NOT NULL DEFAULT 0,
  "diagnosticsJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CandidatePoolPopulationRecord_pkey" PRIMARY KEY ("id")
);

-- CampaignCandidatePoolSummary
CREATE TABLE "CampaignCandidatePoolSummary" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "totalCandidates" INTEGER NOT NULL DEFAULT 0,
  "pendingCount" INTEGER NOT NULL DEFAULT 0,
  "readyCount" INTEGER NOT NULL DEFAULT 0,
  "rejectedCount" INTEGER NOT NULL DEFAULT 0,
  "suppressedCount" INTEGER NOT NULL DEFAULT 0,
  "dispatchedCount" INTEGER NOT NULL DEFAULT 0,
  "repliedCount" INTEGER NOT NULL DEFAULT 0,
  "latestSourceRunId" TEXT,
  "lastPopulatedAt" TIMESTAMP(3),
  "summaryVersion" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CampaignCandidatePoolSummary_pkey" PRIMARY KEY ("id")
);

-- CampaignPoolTarget
CREATE TABLE "CampaignPoolTarget" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "targetReadyCount" INTEGER NOT NULL,
  "maxPendingCount" INTEGER,
  "strategyNotes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CampaignPoolTarget_pkey" PRIMARY KEY ("id")
);

-- Uniques
CREATE UNIQUE INDEX "OutboundCandidate_campaignId_dedupeFingerprint_key" ON "OutboundCandidate"("campaignId", "dedupeFingerprint");
CREATE UNIQUE INDEX "CampaignCandidatePoolSummary_campaignId_key" ON "CampaignCandidatePoolSummary"("campaignId");
CREATE UNIQUE INDEX "CampaignPoolTarget_campaignId_key" ON "CampaignPoolTarget"("campaignId");

-- Indexes
CREATE INDEX "CandidateSourceRun_campaignId_createdAt_idx" ON "CandidateSourceRun"("campaignId", "createdAt");
CREATE INDEX "CandidateSourceRun_status_createdAt_idx" ON "CandidateSourceRun"("status", "createdAt");
CREATE INDEX "CandidateSourceRun_sourceLane_status_idx" ON "CandidateSourceRun"("sourceLane", "status");
CREATE INDEX "CandidateSourceRun_runType_createdAt_idx" ON "CandidateSourceRun"("runType", "createdAt");
CREATE INDEX "CandidateSourceRun_initiatedByUserId_createdAt_idx" ON "CandidateSourceRun"("initiatedByUserId", "createdAt");

CREATE INDEX "CandidateNormalizationRun_campaignId_createdAt_idx" ON "CandidateNormalizationRun"("campaignId", "createdAt");
CREATE INDEX "CandidateNormalizationRun_candidateSourceRunId_createdAt_idx" ON "CandidateNormalizationRun"("candidateSourceRunId", "createdAt");
CREATE INDEX "CandidateNormalizationRun_status_createdAt_idx" ON "CandidateNormalizationRun"("status", "createdAt");

CREATE INDEX "RawCandidateInput_campaignId_createdAt_idx" ON "RawCandidateInput"("campaignId", "createdAt");
CREATE INDEX "RawCandidateInput_candidateSourceRunId_createdAt_idx" ON "RawCandidateInput"("candidateSourceRunId", "createdAt");
CREATE INDEX "RawCandidateInput_sourceLane_createdAt_idx" ON "RawCandidateInput"("sourceLane", "createdAt");
CREATE INDEX "RawCandidateInput_dedupeFingerprint_idx" ON "RawCandidateInput"("dedupeFingerprint");

CREATE INDEX "OutboundCandidate_campaignId_status_createdAt_idx" ON "OutboundCandidate"("campaignId", "status", "createdAt");
CREATE INDEX "OutboundCandidate_candidateSourceRunId_createdAt_idx" ON "OutboundCandidate"("candidateSourceRunId", "createdAt");
CREATE INDEX "OutboundCandidate_candidateNormalizationRunId_createdAt_idx" ON "OutboundCandidate"("candidateNormalizationRunId", "createdAt");
CREATE INDEX "OutboundCandidate_sourceLane_status_idx" ON "OutboundCandidate"("sourceLane", "status");
CREATE INDEX "OutboundCandidate_dedupeFingerprint_idx" ON "OutboundCandidate"("dedupeFingerprint");

CREATE INDEX "CandidateDedupeDecision_campaignId_createdAt_idx" ON "CandidateDedupeDecision"("campaignId", "createdAt");
CREATE INDEX "CandidateDedupeDecision_candidateSourceRunId_createdAt_idx" ON "CandidateDedupeDecision"("candidateSourceRunId", "createdAt");
CREATE INDEX "CandidateDedupeDecision_sourceLane_createdAt_idx" ON "CandidateDedupeDecision"("sourceLane", "createdAt");
CREATE INDEX "CandidateDedupeDecision_dedupeFingerprint_idx" ON "CandidateDedupeDecision"("dedupeFingerprint");

CREATE INDEX "CandidatePoolPopulationRecord_campaignId_createdAt_idx" ON "CandidatePoolPopulationRecord"("campaignId", "createdAt");
CREATE INDEX "CandidatePoolPopulationRecord_campaignLaunchRecordId_createdAt_idx" ON "CandidatePoolPopulationRecord"("campaignLaunchRecordId", "createdAt");
CREATE INDEX "CandidatePoolPopulationRecord_candidateSourceRunId_createdAt_idx" ON "CandidatePoolPopulationRecord"("candidateSourceRunId", "createdAt");

CREATE INDEX "CampaignCandidatePoolSummary_updatedAt_idx" ON "CampaignCandidatePoolSummary"("updatedAt");
CREATE INDEX "CampaignPoolTarget_updatedAt_idx" ON "CampaignPoolTarget"("updatedAt");

-- FKs
ALTER TABLE "CandidateSourceRun" ADD CONSTRAINT "CandidateSourceRun_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CandidateSourceRun" ADD CONSTRAINT "CandidateSourceRun_initiatedByUserId_fkey"
  FOREIGN KEY ("initiatedByUserId") REFERENCES "OperatorUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CandidateNormalizationRun" ADD CONSTRAINT "CandidateNormalizationRun_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CandidateNormalizationRun" ADD CONSTRAINT "CandidateNormalizationRun_candidateSourceRunId_fkey"
  FOREIGN KEY ("candidateSourceRunId") REFERENCES "CandidateSourceRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RawCandidateInput" ADD CONSTRAINT "RawCandidateInput_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RawCandidateInput" ADD CONSTRAINT "RawCandidateInput_candidateSourceRunId_fkey"
  FOREIGN KEY ("candidateSourceRunId") REFERENCES "CandidateSourceRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OutboundCandidate" ADD CONSTRAINT "OutboundCandidate_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OutboundCandidate" ADD CONSTRAINT "OutboundCandidate_candidateSourceRunId_fkey"
  FOREIGN KEY ("candidateSourceRunId") REFERENCES "CandidateSourceRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OutboundCandidate" ADD CONSTRAINT "OutboundCandidate_candidateNormalizationRunId_fkey"
  FOREIGN KEY ("candidateNormalizationRunId") REFERENCES "CandidateNormalizationRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CandidateDedupeDecision" ADD CONSTRAINT "CandidateDedupeDecision_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CandidateDedupeDecision" ADD CONSTRAINT "CandidateDedupeDecision_candidateSourceRunId_fkey"
  FOREIGN KEY ("candidateSourceRunId") REFERENCES "CandidateSourceRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CandidatePoolPopulationRecord" ADD CONSTRAINT "CandidatePoolPopulationRecord_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CandidatePoolPopulationRecord" ADD CONSTRAINT "CandidatePoolPopulationRecord_campaignLaunchRecordId_fkey"
  FOREIGN KEY ("campaignLaunchRecordId") REFERENCES "CampaignLaunchRecord"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CandidatePoolPopulationRecord" ADD CONSTRAINT "CandidatePoolPopulationRecord_candidateSourceRunId_fkey"
  FOREIGN KEY ("candidateSourceRunId") REFERENCES "CandidateSourceRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CampaignCandidatePoolSummary" ADD CONSTRAINT "CampaignCandidatePoolSummary_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CampaignPoolTarget" ADD CONSTRAINT "CampaignPoolTarget_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
