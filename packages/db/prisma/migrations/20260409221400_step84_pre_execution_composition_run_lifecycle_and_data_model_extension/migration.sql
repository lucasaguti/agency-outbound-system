CREATE TYPE "PreExecutionCompositionStatus" AS ENUM (
  'DRAFT_PROMPT',
  'APPROVED_FOR_EXECUTION',
  'REJECTED_PRE_EXECUTION',
  'EXECUTED'
);

ALTER TABLE "OutboundCompositionRun"
  ADD COLUMN IF NOT EXISTS "preExecutionStatus" "PreExecutionCompositionStatus" NOT NULL DEFAULT 'EXECUTED',
  ADD COLUMN IF NOT EXISTS "promptSnapshotHash" TEXT,
  ADD COLUMN IF NOT EXISTS "approvedBy" TEXT,
  ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "approvalReason" TEXT,
  ADD COLUMN IF NOT EXISTS "riskTriggerFlags" JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS "approvalRequired" BOOLEAN NOT NULL DEFAULT false;

UPDATE "OutboundCompositionRun"
SET "preExecutionStatus" = 'EXECUTED'
WHERE "preExecutionStatus" IS NULL
  AND "status" IN ('READY_TO_SEND', 'FALLBACK_READY', 'REVIEW_REQUIRED', 'FAILED', 'VALIDATED', 'COMPOSED');

CREATE INDEX IF NOT EXISTS "OutboundCompositionRun_preExecutionStatus_createdAt_idx"
  ON "OutboundCompositionRun"("preExecutionStatus", "createdAt");

