-- Step 38: Dual-lane candidate ingestion research architecture and control flow

CREATE TYPE "ResearchLaneType" AS ENUM (
  'DISCOVERY',
  'SEED_GUIDED'
);

CREATE TYPE "SeedResearchProfileStatus" AS ENUM (
  'CREATED',
  'RESEARCH_PENDING',
  'RESEARCH_ENQUEUED',
  'RESEARCH_COMPLETED',
  'RESEARCH_FAILED',
  'BLOCKED'
);

CREATE TYPE "ResearchRunStatus" AS ENUM (
  'QUEUED',
  'RUNNING',
  'COMPLETED',
  'REVIEW_REQUIRED',
  'FAILED',
  'DISCARDED'
);

CREATE TYPE "HypothesisPipelineStatus" AS ENUM (
  'HYPOTHESIS_CREATED',
  'CANONICALIZATION_PENDING',
  'REVIEW_REQUIRED',
  'SENDABLE_APPROVED',
  'DISQUALIFIED',
  'ENROLLED'
);

CREATE TYPE "GeographyAssessmentStatus" AS ENUM (
  'IN_SCOPE',
  'OUT_OF_SCOPE',
  'NEEDS_REVIEW'
);

CREATE TABLE "SeedResearchProfile" (
  "id" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "campaignId" TEXT,
  "status" "SeedResearchProfileStatus" NOT NULL DEFAULT 'CREATED',
  "requestedBy" TEXT,
  "sourceLabel" TEXT,
  "sourceRef" TEXT,
  "seedPayload" JSONB,
  "normalizedSeed" JSONB,
  "notes" TEXT,
  "blockedReason" TEXT,
  "errorSummary" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "SeedResearchProfile_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ResearchRun" (
  "id" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "campaignId" TEXT,
  "seedResearchProfileId" TEXT,
  "laneType" "ResearchLaneType" NOT NULL,
  "status" "ResearchRunStatus" NOT NULL DEFAULT 'QUEUED',
  "requestedBy" TEXT,
  "querySpec" JSONB,
  "countersSummary" JSONB,
  "evidenceSummary" JSONB,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "errorSummary" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "ResearchRun_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AccountHypothesis" (
  "id" TEXT NOT NULL,
  "researchRunId" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "campaignId" TEXT,
  "status" "HypothesisPipelineStatus" NOT NULL DEFAULT 'HYPOTHESIS_CREATED',
  "hypothesisKey" TEXT,
  "accountName" TEXT NOT NULL,
  "websiteOrDomain" TEXT,
  "geography" TEXT,
  "accountType" TEXT,
  "industrySegment" TEXT,
  "confidence" DOUBLE PRECISION,
  "canonicalAccountId" TEXT,
  "rejectionReason" TEXT,
  "evidenceBundle" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "AccountHypothesis_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ContactHypothesis" (
  "id" TEXT NOT NULL,
  "researchRunId" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "campaignId" TEXT,
  "accountHypothesisId" TEXT,
  "status" "HypothesisPipelineStatus" NOT NULL DEFAULT 'HYPOTHESIS_CREATED',
  "hypothesisKey" TEXT,
  "firstName" TEXT NOT NULL,
  "lastName" TEXT,
  "title" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "location" TEXT,
  "confidence" DOUBLE PRECISION,
  "canonicalContactId" TEXT,
  "rejectionReason" TEXT,
  "evidenceBundle" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "ContactHypothesis_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GeographyAssessment" (
  "id" TEXT NOT NULL,
  "researchRunId" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "campaignId" TEXT,
  "targetType" TEXT NOT NULL,
  "targetRef" TEXT,
  "geographyInput" TEXT,
  "status" "GeographyAssessmentStatus" NOT NULL DEFAULT 'NEEDS_REVIEW',
  "rationale" TEXT,
  "evidenceBundle" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "GeographyAssessment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SeedResearchProfile_clientId_status_createdAt_idx"
  ON "SeedResearchProfile"("clientId", "status", "createdAt");

CREATE INDEX "SeedResearchProfile_campaignId_status_createdAt_idx"
  ON "SeedResearchProfile"("campaignId", "status", "createdAt");

CREATE INDEX "ResearchRun_clientId_status_createdAt_idx"
  ON "ResearchRun"("clientId", "status", "createdAt");

CREATE INDEX "ResearchRun_campaignId_createdAt_idx"
  ON "ResearchRun"("campaignId", "createdAt");

CREATE INDEX "ResearchRun_seedResearchProfileId_createdAt_idx"
  ON "ResearchRun"("seedResearchProfileId", "createdAt");

CREATE INDEX "AccountHypothesis_researchRunId_status_createdAt_idx"
  ON "AccountHypothesis"("researchRunId", "status", "createdAt");

CREATE INDEX "AccountHypothesis_clientId_campaignId_status_idx"
  ON "AccountHypothesis"("clientId", "campaignId", "status");

CREATE INDEX "AccountHypothesis_canonicalAccountId_idx"
  ON "AccountHypothesis"("canonicalAccountId");

CREATE INDEX "ContactHypothesis_researchRunId_status_createdAt_idx"
  ON "ContactHypothesis"("researchRunId", "status", "createdAt");

CREATE INDEX "ContactHypothesis_clientId_campaignId_status_idx"
  ON "ContactHypothesis"("clientId", "campaignId", "status");

CREATE INDEX "ContactHypothesis_email_idx"
  ON "ContactHypothesis"("email");

CREATE INDEX "ContactHypothesis_canonicalContactId_idx"
  ON "ContactHypothesis"("canonicalContactId");

CREATE INDEX "GeographyAssessment_researchRunId_status_createdAt_idx"
  ON "GeographyAssessment"("researchRunId", "status", "createdAt");

CREATE INDEX "GeographyAssessment_clientId_campaignId_status_idx"
  ON "GeographyAssessment"("clientId", "campaignId", "status");

CREATE INDEX "GeographyAssessment_targetType_targetRef_idx"
  ON "GeographyAssessment"("targetType", "targetRef");

ALTER TABLE "SeedResearchProfile"
  ADD CONSTRAINT "SeedResearchProfile_clientId_fkey"
  FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SeedResearchProfile"
  ADD CONSTRAINT "SeedResearchProfile_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ResearchRun"
  ADD CONSTRAINT "ResearchRun_clientId_fkey"
  FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ResearchRun"
  ADD CONSTRAINT "ResearchRun_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ResearchRun"
  ADD CONSTRAINT "ResearchRun_seedResearchProfileId_fkey"
  FOREIGN KEY ("seedResearchProfileId") REFERENCES "SeedResearchProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AccountHypothesis"
  ADD CONSTRAINT "AccountHypothesis_researchRunId_fkey"
  FOREIGN KEY ("researchRunId") REFERENCES "ResearchRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AccountHypothesis"
  ADD CONSTRAINT "AccountHypothesis_clientId_fkey"
  FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AccountHypothesis"
  ADD CONSTRAINT "AccountHypothesis_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AccountHypothesis"
  ADD CONSTRAINT "AccountHypothesis_canonicalAccountId_fkey"
  FOREIGN KEY ("canonicalAccountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ContactHypothesis"
  ADD CONSTRAINT "ContactHypothesis_researchRunId_fkey"
  FOREIGN KEY ("researchRunId") REFERENCES "ResearchRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ContactHypothesis"
  ADD CONSTRAINT "ContactHypothesis_clientId_fkey"
  FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ContactHypothesis"
  ADD CONSTRAINT "ContactHypothesis_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ContactHypothesis"
  ADD CONSTRAINT "ContactHypothesis_accountHypothesisId_fkey"
  FOREIGN KEY ("accountHypothesisId") REFERENCES "AccountHypothesis"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ContactHypothesis"
  ADD CONSTRAINT "ContactHypothesis_canonicalContactId_fkey"
  FOREIGN KEY ("canonicalContactId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "GeographyAssessment"
  ADD CONSTRAINT "GeographyAssessment_researchRunId_fkey"
  FOREIGN KEY ("researchRunId") REFERENCES "ResearchRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GeographyAssessment"
  ADD CONSTRAINT "GeographyAssessment_clientId_fkey"
  FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GeographyAssessment"
  ADD CONSTRAINT "GeographyAssessment_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

