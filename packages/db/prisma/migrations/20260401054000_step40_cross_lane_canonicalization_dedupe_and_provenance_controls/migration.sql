-- Step 40: Cross-lane canonicalization, dedupe, and provenance controls

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ResearchMergeStatus') THEN
    CREATE TYPE "ResearchMergeStatus" AS ENUM ('NOT_EVALUATED', 'MATCHED', 'AMBIGUOUS', 'CONFLICT', 'MANUAL_REVIEW_REQUIRED');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'CandidateMergeDecisionStatus') THEN
    CREATE TYPE "CandidateMergeDecisionStatus" AS ENUM ('PROPOSED', 'APPROVED', 'REJECTED');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ProvenanceAssertionType') THEN
    CREATE TYPE "ProvenanceAssertionType" AS ENUM ('DIRECT', 'INFERRED');
  END IF;
END $$;

ALTER TABLE "SeedResearchProfile"
  ADD COLUMN IF NOT EXISTS "linkedCanonicalAccountId" TEXT,
  ADD COLUMN IF NOT EXISTS "lastResearchRunId" TEXT,
  ADD COLUMN IF NOT EXISTS "supersededBySeedProfileId" TEXT;

ALTER TABLE "ResearchRun"
  ADD COLUMN IF NOT EXISTS "linkedCanonicalAccountId" TEXT,
  ADD COLUMN IF NOT EXISTS "linkedCanonicalContactIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "duplicateOfResearchRunId" TEXT;

ALTER TABLE "AccountHypothesis"
  ADD COLUMN IF NOT EXISTS "canonicalMatchCandidateId" TEXT,
  ADD COLUMN IF NOT EXISTS "matchConfidence" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "mergeDecision" TEXT,
  ADD COLUMN IF NOT EXISTS "accountMergeStatus" "ResearchMergeStatus" NOT NULL DEFAULT 'NOT_EVALUATED',
  ADD COLUMN IF NOT EXISTS "accountConflictFlags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "reviewRequiredReason" TEXT;

ALTER TABLE "ContactHypothesis"
  ADD COLUMN IF NOT EXISTS "canonicalMatchCandidateId" TEXT,
  ADD COLUMN IF NOT EXISTS "matchConfidence" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "mergeDecision" TEXT,
  ADD COLUMN IF NOT EXISTS "contactMergeStatus" "ResearchMergeStatus" NOT NULL DEFAULT 'NOT_EVALUATED',
  ADD COLUMN IF NOT EXISTS "contactConflictFlags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "reviewRequiredReason" TEXT;

CREATE TABLE IF NOT EXISTS "ResearchEvidence" (
  "id" TEXT NOT NULL,
  "researchRunId" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "campaignId" TEXT,
  "evidenceType" TEXT NOT NULL,
  "sourceType" TEXT NOT NULL,
  "sourceUrl" TEXT,
  "normalizedSourceUrl" TEXT,
  "sourceHost" TEXT,
  "contentHash" TEXT NOT NULL,
  "snippetHash" TEXT,
  "title" TEXT,
  "snippet" TEXT,
  "payload" JSONB,
  "capturedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "ResearchEvidence_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "FieldProvenance" (
  "id" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "campaignId" TEXT,
  "researchRunId" TEXT,
  "accountHypothesisId" TEXT,
  "contactHypothesisId" TEXT,
  "evidenceId" TEXT,
  "field" TEXT NOT NULL,
  "valueSnapshot" TEXT,
  "sourceType" TEXT NOT NULL,
  "sourceUrl" TEXT,
  "assertionType" "ProvenanceAssertionType" NOT NULL,
  "confidence" DOUBLE PRECISION,
  "captureTimestamp" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "FieldProvenance_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CandidateMergeDecision" (
  "id" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "campaignId" TEXT,
  "researchRunId" TEXT,
  "accountHypothesisId" TEXT,
  "contactHypothesisId" TEXT,
  "candidateType" TEXT NOT NULL,
  "duplicateCandidateId" TEXT,
  "canonicalRecordId" TEXT,
  "decisionStatus" "CandidateMergeDecisionStatus" NOT NULL DEFAULT 'PROPOSED',
  "decisionReason" TEXT,
  "conflictFlags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "decidedBy" TEXT,
  "decidedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "CandidateMergeDecision_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SeedResearchProfile_linkedCanonicalAccountId_idx"
  ON "SeedResearchProfile"("linkedCanonicalAccountId");
CREATE INDEX IF NOT EXISTS "SeedResearchProfile_lastResearchRunId_idx"
  ON "SeedResearchProfile"("lastResearchRunId");
CREATE INDEX IF NOT EXISTS "SeedResearchProfile_supersededBySeedProfileId_idx"
  ON "SeedResearchProfile"("supersededBySeedProfileId");

CREATE INDEX IF NOT EXISTS "ResearchRun_linkedCanonicalAccountId_idx"
  ON "ResearchRun"("linkedCanonicalAccountId");
CREATE INDEX IF NOT EXISTS "ResearchRun_duplicateOfResearchRunId_idx"
  ON "ResearchRun"("duplicateOfResearchRunId");

CREATE INDEX IF NOT EXISTS "AccountHypothesis_canonicalMatchCandidateId_idx"
  ON "AccountHypothesis"("canonicalMatchCandidateId");
CREATE INDEX IF NOT EXISTS "AccountHypothesis_accountMergeStatus_idx"
  ON "AccountHypothesis"("accountMergeStatus");

CREATE INDEX IF NOT EXISTS "ContactHypothesis_canonicalMatchCandidateId_idx"
  ON "ContactHypothesis"("canonicalMatchCandidateId");
CREATE INDEX IF NOT EXISTS "ContactHypothesis_contactMergeStatus_idx"
  ON "ContactHypothesis"("contactMergeStatus");

CREATE UNIQUE INDEX IF NOT EXISTS "ResearchEvidence_researchRunId_contentHash_key"
  ON "ResearchEvidence"("researchRunId", "contentHash");
CREATE INDEX IF NOT EXISTS "ResearchEvidence_clientId_createdAt_idx"
  ON "ResearchEvidence"("clientId", "createdAt");
CREATE INDEX IF NOT EXISTS "ResearchEvidence_campaignId_createdAt_idx"
  ON "ResearchEvidence"("campaignId", "createdAt");
CREATE INDEX IF NOT EXISTS "ResearchEvidence_normalizedSourceUrl_idx"
  ON "ResearchEvidence"("normalizedSourceUrl");

CREATE INDEX IF NOT EXISTS "FieldProvenance_clientId_field_createdAt_idx"
  ON "FieldProvenance"("clientId", "field", "createdAt");
CREATE INDEX IF NOT EXISTS "FieldProvenance_campaignId_field_createdAt_idx"
  ON "FieldProvenance"("campaignId", "field", "createdAt");
CREATE INDEX IF NOT EXISTS "FieldProvenance_accountHypothesisId_idx"
  ON "FieldProvenance"("accountHypothesisId");
CREATE INDEX IF NOT EXISTS "FieldProvenance_contactHypothesisId_idx"
  ON "FieldProvenance"("contactHypothesisId");
CREATE INDEX IF NOT EXISTS "FieldProvenance_researchRunId_idx"
  ON "FieldProvenance"("researchRunId");
CREATE INDEX IF NOT EXISTS "FieldProvenance_evidenceId_idx"
  ON "FieldProvenance"("evidenceId");

CREATE INDEX IF NOT EXISTS "CandidateMergeDecision_clientId_candidateType_decisionStatus_createdAt_idx"
  ON "CandidateMergeDecision"("clientId", "candidateType", "decisionStatus", "createdAt");
CREATE INDEX IF NOT EXISTS "CandidateMergeDecision_campaignId_candidateType_decisionStatus_createdAt_idx"
  ON "CandidateMergeDecision"("campaignId", "candidateType", "decisionStatus", "createdAt");
CREATE INDEX IF NOT EXISTS "CandidateMergeDecision_researchRunId_idx"
  ON "CandidateMergeDecision"("researchRunId");
CREATE INDEX IF NOT EXISTS "CandidateMergeDecision_accountHypothesisId_idx"
  ON "CandidateMergeDecision"("accountHypothesisId");
CREATE INDEX IF NOT EXISTS "CandidateMergeDecision_contactHypothesisId_idx"
  ON "CandidateMergeDecision"("contactHypothesisId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SeedResearchProfile_linkedCanonicalAccountId_fkey') THEN
    ALTER TABLE "SeedResearchProfile"
      ADD CONSTRAINT "SeedResearchProfile_linkedCanonicalAccountId_fkey"
      FOREIGN KEY ("linkedCanonicalAccountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SeedResearchProfile_lastResearchRunId_fkey') THEN
    ALTER TABLE "SeedResearchProfile"
      ADD CONSTRAINT "SeedResearchProfile_lastResearchRunId_fkey"
      FOREIGN KEY ("lastResearchRunId") REFERENCES "ResearchRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SeedResearchProfile_supersededBySeedProfileId_fkey') THEN
    ALTER TABLE "SeedResearchProfile"
      ADD CONSTRAINT "SeedResearchProfile_supersededBySeedProfileId_fkey"
      FOREIGN KEY ("supersededBySeedProfileId") REFERENCES "SeedResearchProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResearchRun_linkedCanonicalAccountId_fkey') THEN
    ALTER TABLE "ResearchRun"
      ADD CONSTRAINT "ResearchRun_linkedCanonicalAccountId_fkey"
      FOREIGN KEY ("linkedCanonicalAccountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResearchRun_duplicateOfResearchRunId_fkey') THEN
    ALTER TABLE "ResearchRun"
      ADD CONSTRAINT "ResearchRun_duplicateOfResearchRunId_fkey"
      FOREIGN KEY ("duplicateOfResearchRunId") REFERENCES "ResearchRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResearchEvidence_researchRunId_fkey') THEN
    ALTER TABLE "ResearchEvidence"
      ADD CONSTRAINT "ResearchEvidence_researchRunId_fkey"
      FOREIGN KEY ("researchRunId") REFERENCES "ResearchRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResearchEvidence_clientId_fkey') THEN
    ALTER TABLE "ResearchEvidence"
      ADD CONSTRAINT "ResearchEvidence_clientId_fkey"
      FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResearchEvidence_campaignId_fkey') THEN
    ALTER TABLE "ResearchEvidence"
      ADD CONSTRAINT "ResearchEvidence_campaignId_fkey"
      FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FieldProvenance_clientId_fkey') THEN
    ALTER TABLE "FieldProvenance"
      ADD CONSTRAINT "FieldProvenance_clientId_fkey"
      FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FieldProvenance_campaignId_fkey') THEN
    ALTER TABLE "FieldProvenance"
      ADD CONSTRAINT "FieldProvenance_campaignId_fkey"
      FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FieldProvenance_researchRunId_fkey') THEN
    ALTER TABLE "FieldProvenance"
      ADD CONSTRAINT "FieldProvenance_researchRunId_fkey"
      FOREIGN KEY ("researchRunId") REFERENCES "ResearchRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FieldProvenance_accountHypothesisId_fkey') THEN
    ALTER TABLE "FieldProvenance"
      ADD CONSTRAINT "FieldProvenance_accountHypothesisId_fkey"
      FOREIGN KEY ("accountHypothesisId") REFERENCES "AccountHypothesis"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FieldProvenance_contactHypothesisId_fkey') THEN
    ALTER TABLE "FieldProvenance"
      ADD CONSTRAINT "FieldProvenance_contactHypothesisId_fkey"
      FOREIGN KEY ("contactHypothesisId") REFERENCES "ContactHypothesis"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FieldProvenance_evidenceId_fkey') THEN
    ALTER TABLE "FieldProvenance"
      ADD CONSTRAINT "FieldProvenance_evidenceId_fkey"
      FOREIGN KEY ("evidenceId") REFERENCES "ResearchEvidence"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CandidateMergeDecision_clientId_fkey') THEN
    ALTER TABLE "CandidateMergeDecision"
      ADD CONSTRAINT "CandidateMergeDecision_clientId_fkey"
      FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CandidateMergeDecision_campaignId_fkey') THEN
    ALTER TABLE "CandidateMergeDecision"
      ADD CONSTRAINT "CandidateMergeDecision_campaignId_fkey"
      FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CandidateMergeDecision_researchRunId_fkey') THEN
    ALTER TABLE "CandidateMergeDecision"
      ADD CONSTRAINT "CandidateMergeDecision_researchRunId_fkey"
      FOREIGN KEY ("researchRunId") REFERENCES "ResearchRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CandidateMergeDecision_accountHypothesisId_fkey') THEN
    ALTER TABLE "CandidateMergeDecision"
      ADD CONSTRAINT "CandidateMergeDecision_accountHypothesisId_fkey"
      FOREIGN KEY ("accountHypothesisId") REFERENCES "AccountHypothesis"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CandidateMergeDecision_contactHypothesisId_fkey') THEN
    ALTER TABLE "CandidateMergeDecision"
      ADD CONSTRAINT "CandidateMergeDecision_contactHypothesisId_fkey"
      FOREIGN KEY ("contactHypothesisId") REFERENCES "ContactHypothesis"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

