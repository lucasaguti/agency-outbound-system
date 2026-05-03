-- Phase 5 Step 02 additive migration

DO $$ BEGIN
  ALTER TYPE "CampaignStatus" ADD VALUE IF NOT EXISTS 'READY';
  ALTER TYPE "CampaignStatus" ADD VALUE IF NOT EXISTS 'LAUNCHED';
  ALTER TYPE "CampaignStatus" ADD VALUE IF NOT EXISTS 'FAILED';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TYPE "CampaignLaunchRecordStatus" ADD VALUE IF NOT EXISTS 'ACTIVATION_QUEUED';
  ALTER TYPE "CampaignLaunchRecordStatus" ADD VALUE IF NOT EXISTS 'ACTIVATION_STARTED';
  ALTER TYPE "CampaignLaunchRecordStatus" ADD VALUE IF NOT EXISTS 'ACTIVATION_COMPLETED';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN CREATE TYPE "LaunchRecordStatus" AS ENUM ('REQUESTED','ACCEPTED','REJECTED','CANCELED','ACTIVATION_QUEUED','ACTIVATION_STARTED','ACTIVATION_COMPLETED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ActivationStatus" AS ENUM ('QUEUED','RUNNING','SUCCEEDED','FAILED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "BackgroundJobType" AS ENUM ('CAMPAIGN_ACTIVATION','DISPATCH_PLANNING','DISPATCH_EXECUTION','RUNTIME_SUMMARY_REFRESH'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "BackgroundJobStatus" AS ENUM ('QUEUED','RUNNING','SUCCEEDED','FAILED','CANCELED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "EnrollmentStatus" AS ENUM ('PENDING','ENROLLED','DISPATCHED','REPLIED','FAILED','SUPPRESSED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "DispatchJobStatus" AS ENUM ('QUEUED','PLANNED','COMPOSING','READY','DISPATCHING','SENT','FAILED','CANCELED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "CompositionStatus" AS ENUM ('PENDING','COMPOSING','READY','FAILED','FALLBACK'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "CampaignLaunchRecord"
  ADD COLUMN IF NOT EXISTS "activationQueuedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "activationStartedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "activationCompletedAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "CampaignActivationRecord" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL,
  "campaignLaunchRecordId" TEXT NOT NULL,
  "status" "ActivationStatus" NOT NULL DEFAULT 'QUEUED',
  "queuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  "failureReason" TEXT,
  "diagnosticsJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE IF NOT EXISTS "BackgroundJob" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL,
  "jobType" "BackgroundJobType" NOT NULL,
  "status" "BackgroundJobStatus" NOT NULL DEFAULT 'QUEUED',
  "idempotencyKey" TEXT,
  "payloadJson" JSONB,
  "resultJson" JSONB,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  "scheduledAt" TIMESTAMP(3),
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  "nextEligibleAt" TIMESTAMP(3),
  "errorSummary" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE IF NOT EXISTS "CampaignEnrollment" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL,
  "outboundCandidateId" TEXT NOT NULL,
  "sequenceId" TEXT NOT NULL,
  "status" "EnrollmentStatus" NOT NULL DEFAULT 'PENDING',
  "enrolledAt" TIMESTAMP(3),
  "nextEligibleAt" TIMESTAMP(3),
  "lastDispatchedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  "failureReason" TEXT,
  "metadataJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE IF NOT EXISTS "DispatchPlanningRun" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL,
  "backgroundJobId" TEXT,
  "status" "BackgroundJobStatus" NOT NULL DEFAULT 'QUEUED',
  "plannedCount" INTEGER NOT NULL DEFAULT 0,
  "diagnosticsJson" JSONB,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE IF NOT EXISTS "MessageArtifact" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL,
  "dispatchJobId" TEXT,
  "status" "CompositionStatus" NOT NULL DEFAULT 'PENDING',
  "providerModel" TEXT,
  "subject" TEXT,
  "bodyText" TEXT,
  "bodyHtml" TEXT,
  "promptJson" JSONB,
  "outputJson" JSONB,
  "composedAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  "failureReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE IF NOT EXISTS "DispatchJob" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL,
  "dispatchPlanningRunId" TEXT,
  "backgroundJobId" TEXT,
  "enrollmentId" TEXT NOT NULL,
  "outboundCandidateId" TEXT NOT NULL,
  "sequenceId" TEXT NOT NULL,
  "sequenceStepId" TEXT,
  "sendingIdentityId" TEXT,
  "messageArtifactId" TEXT,
  "status" "DispatchJobStatus" NOT NULL DEFAULT 'QUEUED',
  "compositionStatus" "CompositionStatus" NOT NULL DEFAULT 'PENDING',
  "scheduledAt" TIMESTAMP(3),
  "nextEligibleAt" TIMESTAMP(3),
  "sentAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  "failureReason" TEXT,
  "attemptCount" INTEGER NOT NULL DEFAULT 0,
  "providerMessageId" TEXT,
  "metadataJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE IF NOT EXISTS "SendGridDispatchAttempt" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL,
  "dispatchJobId" TEXT NOT NULL,
  "backgroundJobId" TEXT,
  "sendingIdentityId" TEXT,
  "messageArtifactId" TEXT,
  "status" "DispatchJobStatus" NOT NULL DEFAULT 'QUEUED',
  "providerMessageId" TEXT,
  "providerStatusCode" INTEGER,
  "requestJson" JSONB,
  "responseJson" JSONB,
  "attemptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sentAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  "nextEligibleAt" TIMESTAMP(3),
  "errorSummary" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE IF NOT EXISTS "DispatchEvent" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL,
  "dispatchJobId" TEXT,
  "backgroundJobId" TEXT,
  "enrollmentId" TEXT,
  "outboundCandidateId" TEXT,
  "eventType" TEXT NOT NULL,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "detailsJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "CampaignRuntimeSummary" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL,
  "activationStatus" "ActivationStatus",
  "launchRecordId" TEXT,
  "totalEnrollments" INTEGER NOT NULL DEFAULT 0,
  "queuedDispatchJobs" INTEGER NOT NULL DEFAULT 0,
  "sentDispatchJobs" INTEGER NOT NULL DEFAULT 0,
  "failedDispatchJobs" INTEGER NOT NULL DEFAULT 0,
  "repliedCount" INTEGER NOT NULL DEFAULT 0,
  "lastPlannedAt" TIMESTAMP(3),
  "lastSentAt" TIMESTAMP(3),
  "lastEventAt" TIMESTAMP(3),
  "summaryJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "CampaignEnrollment_campaignId_outboundCandidateId_key" ON "CampaignEnrollment"("campaignId", "outboundCandidateId");
CREATE UNIQUE INDEX IF NOT EXISTS "CampaignRuntimeSummary_campaignId_key" ON "CampaignRuntimeSummary"("campaignId");
CREATE UNIQUE INDEX IF NOT EXISTS "DispatchJob_messageArtifactId_key" ON "DispatchJob"("messageArtifactId");
CREATE UNIQUE INDEX IF NOT EXISTS "MessageArtifact_dispatchJobId_key" ON "MessageArtifact"("dispatchJobId");

CREATE INDEX IF NOT EXISTS "CampaignActivationRecord_campaignId_createdAt_idx" ON "CampaignActivationRecord"("campaignId", "createdAt");
CREATE INDEX IF NOT EXISTS "CampaignActivationRecord_campaignLaunchRecordId_createdAt_idx" ON "CampaignActivationRecord"("campaignLaunchRecordId", "createdAt");
CREATE INDEX IF NOT EXISTS "CampaignActivationRecord_status_createdAt_idx" ON "CampaignActivationRecord"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "BackgroundJob_campaignId_createdAt_idx" ON "BackgroundJob"("campaignId", "createdAt");
CREATE INDEX IF NOT EXISTS "CampaignEnrollment_campaignId_status_createdAt_idx" ON "CampaignEnrollment"("campaignId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "DispatchPlanningRun_campaignId_createdAt_idx" ON "DispatchPlanningRun"("campaignId", "createdAt");
CREATE INDEX IF NOT EXISTS "DispatchJob_campaignId_status_createdAt_idx" ON "DispatchJob"("campaignId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "SendGridDispatchAttempt_campaignId_attemptedAt_idx" ON "SendGridDispatchAttempt"("campaignId", "attemptedAt");
CREATE INDEX IF NOT EXISTS "DispatchEvent_campaignId_occurredAt_idx" ON "DispatchEvent"("campaignId", "occurredAt");
CREATE INDEX IF NOT EXISTS "CampaignRuntimeSummary_updatedAt_idx" ON "CampaignRuntimeSummary"("updatedAt");

ALTER TABLE "CampaignActivationRecord" ADD CONSTRAINT "CampaignActivationRecord_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignActivationRecord" ADD CONSTRAINT "CampaignActivationRecord_campaignLaunchRecordId_fkey" FOREIGN KEY ("campaignLaunchRecordId") REFERENCES "CampaignLaunchRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BackgroundJob" ADD CONSTRAINT "BackgroundJob_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignEnrollment" ADD CONSTRAINT "CampaignEnrollment_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignEnrollment" ADD CONSTRAINT "CampaignEnrollment_outboundCandidateId_fkey" FOREIGN KEY ("outboundCandidateId") REFERENCES "OutboundCandidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignEnrollment" ADD CONSTRAINT "CampaignEnrollment_sequenceId_fkey" FOREIGN KEY ("sequenceId") REFERENCES "Sequence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DispatchPlanningRun" ADD CONSTRAINT "DispatchPlanningRun_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DispatchPlanningRun" ADD CONSTRAINT "DispatchPlanningRun_backgroundJobId_fkey" FOREIGN KEY ("backgroundJobId") REFERENCES "BackgroundJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MessageArtifact" ADD CONSTRAINT "MessageArtifact_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_dispatchPlanningRunId_fkey" FOREIGN KEY ("dispatchPlanningRunId") REFERENCES "DispatchPlanningRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_backgroundJobId_fkey" FOREIGN KEY ("backgroundJobId") REFERENCES "BackgroundJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "CampaignEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_outboundCandidateId_fkey" FOREIGN KEY ("outboundCandidateId") REFERENCES "OutboundCandidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_sequenceId_fkey" FOREIGN KEY ("sequenceId") REFERENCES "Sequence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_sequenceStepId_fkey" FOREIGN KEY ("sequenceStepId") REFERENCES "SequenceStep"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_sendingIdentityId_fkey" FOREIGN KEY ("sendingIdentityId") REFERENCES "SendingIdentity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_messageArtifactId_fkey" FOREIGN KEY ("messageArtifactId") REFERENCES "MessageArtifact"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SendGridDispatchAttempt" ADD CONSTRAINT "SendGridDispatchAttempt_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SendGridDispatchAttempt" ADD CONSTRAINT "SendGridDispatchAttempt_dispatchJobId_fkey" FOREIGN KEY ("dispatchJobId") REFERENCES "DispatchJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SendGridDispatchAttempt" ADD CONSTRAINT "SendGridDispatchAttempt_backgroundJobId_fkey" FOREIGN KEY ("backgroundJobId") REFERENCES "BackgroundJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SendGridDispatchAttempt" ADD CONSTRAINT "SendGridDispatchAttempt_sendingIdentityId_fkey" FOREIGN KEY ("sendingIdentityId") REFERENCES "SendingIdentity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SendGridDispatchAttempt" ADD CONSTRAINT "SendGridDispatchAttempt_messageArtifactId_fkey" FOREIGN KEY ("messageArtifactId") REFERENCES "MessageArtifact"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchEvent" ADD CONSTRAINT "DispatchEvent_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DispatchEvent" ADD CONSTRAINT "DispatchEvent_dispatchJobId_fkey" FOREIGN KEY ("dispatchJobId") REFERENCES "DispatchJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchEvent" ADD CONSTRAINT "DispatchEvent_backgroundJobId_fkey" FOREIGN KEY ("backgroundJobId") REFERENCES "BackgroundJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchEvent" ADD CONSTRAINT "DispatchEvent_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "CampaignEnrollment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchEvent" ADD CONSTRAINT "DispatchEvent_outboundCandidateId_fkey" FOREIGN KEY ("outboundCandidateId") REFERENCES "OutboundCandidate"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CampaignRuntimeSummary" ADD CONSTRAINT "CampaignRuntimeSummary_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- Phase 5 Step 02 additive migration

DO $$ BEGIN
  ALTER TYPE "CampaignStatus" ADD VALUE IF NOT EXISTS 'READY';
  ALTER TYPE "CampaignStatus" ADD VALUE IF NOT EXISTS 'LAUNCHED';
  ALTER TYPE "CampaignStatus" ADD VALUE IF NOT EXISTS 'FAILED';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TYPE "CampaignLaunchRecordStatus" ADD VALUE IF NOT EXISTS 'ACTIVATION_QUEUED';
  ALTER TYPE "CampaignLaunchRecordStatus" ADD VALUE IF NOT EXISTS 'ACTIVATION_STARTED';
  ALTER TYPE "CampaignLaunchRecordStatus" ADD VALUE IF NOT EXISTS 'ACTIVATION_COMPLETED';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN CREATE TYPE "LaunchRecordStatus" AS ENUM ('REQUESTED','ACCEPTED','REJECTED','CANCELED','ACTIVATION_QUEUED','ACTIVATION_STARTED','ACTIVATION_COMPLETED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ActivationStatus" AS ENUM ('QUEUED','RUNNING','SUCCEEDED','FAILED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "BackgroundJobType" AS ENUM ('CAMPAIGN_ACTIVATION','DISPATCH_PLANNING','DISPATCH_EXECUTION','RUNTIME_SUMMARY_REFRESH'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "BackgroundJobStatus" AS ENUM ('QUEUED','RUNNING','SUCCEEDED','FAILED','CANCELED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "EnrollmentStatus" AS ENUM ('PENDING','ENROLLED','DISPATCHED','REPLIED','FAILED','SUPPRESSED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "DispatchJobStatus" AS ENUM ('QUEUED','PLANNED','COMPOSING','READY','DISPATCHING','SENT','FAILED','CANCELED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "CompositionStatus" AS ENUM ('PENDING','COMPOSING','READY','FAILED','FALLBACK'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "CampaignLaunchRecord"
  ADD COLUMN IF NOT EXISTS "activationQueuedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "activationStartedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "activationCompletedAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "CampaignActivationRecord" ("id" TEXT PRIMARY KEY,"campaignId" TEXT NOT NULL,"campaignLaunchRecordId" TEXT NOT NULL,"status" "ActivationStatus" NOT NULL DEFAULT 'QUEUED',"queuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"startedAt" TIMESTAMP(3),"completedAt" TIMESTAMP(3),"failedAt" TIMESTAMP(3),"failureReason" TEXT,"diagnosticsJson" JSONB,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL);
CREATE TABLE IF NOT EXISTS "BackgroundJob" ("id" TEXT PRIMARY KEY,"campaignId" TEXT NOT NULL,"jobType" "BackgroundJobType" NOT NULL,"status" "BackgroundJobStatus" NOT NULL DEFAULT 'QUEUED',"idempotencyKey" TEXT,"payloadJson" JSONB,"resultJson" JSONB,"attempts" INTEGER NOT NULL DEFAULT 0,"maxAttempts" INTEGER NOT NULL DEFAULT 3,"scheduledAt" TIMESTAMP(3),"startedAt" TIMESTAMP(3),"completedAt" TIMESTAMP(3),"failedAt" TIMESTAMP(3),"nextEligibleAt" TIMESTAMP(3),"errorSummary" TEXT,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL);
CREATE TABLE IF NOT EXISTS "CampaignEnrollment" ("id" TEXT PRIMARY KEY,"campaignId" TEXT NOT NULL,"outboundCandidateId" TEXT NOT NULL,"sequenceId" TEXT NOT NULL,"status" "EnrollmentStatus" NOT NULL DEFAULT 'PENDING',"enrolledAt" TIMESTAMP(3),"nextEligibleAt" TIMESTAMP(3),"lastDispatchedAt" TIMESTAMP(3),"completedAt" TIMESTAMP(3),"failedAt" TIMESTAMP(3),"failureReason" TEXT,"metadataJson" JSONB,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL);
CREATE TABLE IF NOT EXISTS "DispatchPlanningRun" ("id" TEXT PRIMARY KEY,"campaignId" TEXT NOT NULL,"backgroundJobId" TEXT,"status" "BackgroundJobStatus" NOT NULL DEFAULT 'QUEUED',"plannedCount" INTEGER NOT NULL DEFAULT 0,"diagnosticsJson" JSONB,"startedAt" TIMESTAMP(3),"completedAt" TIMESTAMP(3),"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL);
CREATE TABLE IF NOT EXISTS "MessageArtifact" ("id" TEXT PRIMARY KEY,"campaignId" TEXT NOT NULL,"dispatchJobId" TEXT,"status" "CompositionStatus" NOT NULL DEFAULT 'PENDING',"providerModel" TEXT,"subject" TEXT,"bodyText" TEXT,"bodyHtml" TEXT,"promptJson" JSONB,"outputJson" JSONB,"composedAt" TIMESTAMP(3),"failedAt" TIMESTAMP(3),"failureReason" TEXT,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL);
CREATE TABLE IF NOT EXISTS "DispatchJob" ("id" TEXT PRIMARY KEY,"campaignId" TEXT NOT NULL,"dispatchPlanningRunId" TEXT,"backgroundJobId" TEXT,"enrollmentId" TEXT NOT NULL,"outboundCandidateId" TEXT NOT NULL,"sequenceId" TEXT NOT NULL,"sequenceStepId" TEXT,"sendingIdentityId" TEXT,"messageArtifactId" TEXT,"status" "DispatchJobStatus" NOT NULL DEFAULT 'QUEUED',"compositionStatus" "CompositionStatus" NOT NULL DEFAULT 'PENDING',"scheduledAt" TIMESTAMP(3),"nextEligibleAt" TIMESTAMP(3),"sentAt" TIMESTAMP(3),"failedAt" TIMESTAMP(3),"failureReason" TEXT,"attemptCount" INTEGER NOT NULL DEFAULT 0,"providerMessageId" TEXT,"metadataJson" JSONB,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL);
CREATE TABLE IF NOT EXISTS "SendGridDispatchAttempt" ("id" TEXT PRIMARY KEY,"campaignId" TEXT NOT NULL,"dispatchJobId" TEXT NOT NULL,"backgroundJobId" TEXT,"sendingIdentityId" TEXT,"messageArtifactId" TEXT,"status" "DispatchJobStatus" NOT NULL DEFAULT 'QUEUED',"providerMessageId" TEXT,"providerStatusCode" INTEGER,"requestJson" JSONB,"responseJson" JSONB,"attemptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"sentAt" TIMESTAMP(3),"failedAt" TIMESTAMP(3),"nextEligibleAt" TIMESTAMP(3),"errorSummary" TEXT,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL);
CREATE TABLE IF NOT EXISTS "DispatchEvent" ("id" TEXT PRIMARY KEY,"campaignId" TEXT NOT NULL,"dispatchJobId" TEXT,"backgroundJobId" TEXT,"enrollmentId" TEXT,"outboundCandidateId" TEXT,"eventType" TEXT NOT NULL,"occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"detailsJson" JSONB,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS "CampaignRuntimeSummary" ("id" TEXT PRIMARY KEY,"campaignId" TEXT NOT NULL,"activationStatus" "ActivationStatus","launchRecordId" TEXT,"totalEnrollments" INTEGER NOT NULL DEFAULT 0,"queuedDispatchJobs" INTEGER NOT NULL DEFAULT 0,"sentDispatchJobs" INTEGER NOT NULL DEFAULT 0,"failedDispatchJobs" INTEGER NOT NULL DEFAULT 0,"repliedCount" INTEGER NOT NULL DEFAULT 0,"lastPlannedAt" TIMESTAMP(3),"lastSentAt" TIMESTAMP(3),"lastEventAt" TIMESTAMP(3),"summaryJson" JSONB,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL);

CREATE UNIQUE INDEX IF NOT EXISTS "CampaignEnrollment_campaignId_outboundCandidateId_key" ON "CampaignEnrollment"("campaignId", "outboundCandidateId");
CREATE UNIQUE INDEX IF NOT EXISTS "CampaignRuntimeSummary_campaignId_key" ON "CampaignRuntimeSummary"("campaignId");
CREATE UNIQUE INDEX IF NOT EXISTS "DispatchJob_messageArtifactId_key" ON "DispatchJob"("messageArtifactId");
CREATE UNIQUE INDEX IF NOT EXISTS "MessageArtifact_dispatchJobId_key" ON "MessageArtifact"("dispatchJobId");

ALTER TABLE "CampaignActivationRecord" ADD CONSTRAINT "CampaignActivationRecord_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignActivationRecord" ADD CONSTRAINT "CampaignActivationRecord_campaignLaunchRecordId_fkey" FOREIGN KEY ("campaignLaunchRecordId") REFERENCES "CampaignLaunchRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BackgroundJob" ADD CONSTRAINT "BackgroundJob_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignEnrollment" ADD CONSTRAINT "CampaignEnrollment_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignEnrollment" ADD CONSTRAINT "CampaignEnrollment_outboundCandidateId_fkey" FOREIGN KEY ("outboundCandidateId") REFERENCES "OutboundCandidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CampaignEnrollment" ADD CONSTRAINT "CampaignEnrollment_sequenceId_fkey" FOREIGN KEY ("sequenceId") REFERENCES "Sequence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DispatchPlanningRun" ADD CONSTRAINT "DispatchPlanningRun_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DispatchPlanningRun" ADD CONSTRAINT "DispatchPlanningRun_backgroundJobId_fkey" FOREIGN KEY ("backgroundJobId") REFERENCES "BackgroundJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MessageArtifact" ADD CONSTRAINT "MessageArtifact_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_dispatchPlanningRunId_fkey" FOREIGN KEY ("dispatchPlanningRunId") REFERENCES "DispatchPlanningRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_backgroundJobId_fkey" FOREIGN KEY ("backgroundJobId") REFERENCES "BackgroundJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "CampaignEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_outboundCandidateId_fkey" FOREIGN KEY ("outboundCandidateId") REFERENCES "OutboundCandidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_sequenceId_fkey" FOREIGN KEY ("sequenceId") REFERENCES "Sequence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_sequenceStepId_fkey" FOREIGN KEY ("sequenceStepId") REFERENCES "SequenceStep"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_sendingIdentityId_fkey" FOREIGN KEY ("sendingIdentityId") REFERENCES "SendingIdentity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchJob" ADD CONSTRAINT "DispatchJob_messageArtifactId_fkey" FOREIGN KEY ("messageArtifactId") REFERENCES "MessageArtifact"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SendGridDispatchAttempt" ADD CONSTRAINT "SendGridDispatchAttempt_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SendGridDispatchAttempt" ADD CONSTRAINT "SendGridDispatchAttempt_dispatchJobId_fkey" FOREIGN KEY ("dispatchJobId") REFERENCES "DispatchJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SendGridDispatchAttempt" ADD CONSTRAINT "SendGridDispatchAttempt_backgroundJobId_fkey" FOREIGN KEY ("backgroundJobId") REFERENCES "BackgroundJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SendGridDispatchAttempt" ADD CONSTRAINT "SendGridDispatchAttempt_sendingIdentityId_fkey" FOREIGN KEY ("sendingIdentityId") REFERENCES "SendingIdentity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SendGridDispatchAttempt" ADD CONSTRAINT "SendGridDispatchAttempt_messageArtifactId_fkey" FOREIGN KEY ("messageArtifactId") REFERENCES "MessageArtifact"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchEvent" ADD CONSTRAINT "DispatchEvent_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DispatchEvent" ADD CONSTRAINT "DispatchEvent_dispatchJobId_fkey" FOREIGN KEY ("dispatchJobId") REFERENCES "DispatchJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchEvent" ADD CONSTRAINT "DispatchEvent_backgroundJobId_fkey" FOREIGN KEY ("backgroundJobId") REFERENCES "BackgroundJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchEvent" ADD CONSTRAINT "DispatchEvent_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "CampaignEnrollment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DispatchEvent" ADD CONSTRAINT "DispatchEvent_outboundCandidateId_fkey" FOREIGN KEY ("outboundCandidateId") REFERENCES "OutboundCandidate"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CampaignRuntimeSummary" ADD CONSTRAINT "CampaignRuntimeSummary_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
