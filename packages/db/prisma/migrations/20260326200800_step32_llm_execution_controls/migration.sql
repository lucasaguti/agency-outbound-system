-- Step 32: production LLM execution controls

CREATE TYPE "LlmAssistExecutionStatus" AS ENUM (
  'QUEUED',
  'IN_PROGRESS',
  'SUCCEEDED',
  'REVIEW_REQUIRED',
  'FAILED_RETRYABLE',
  'FAILED_TERMINAL',
  'CANCELLED'
);

CREATE TYPE "LlmAssistFailureClass" AS ENUM (
  'NONE',
  'NETWORK',
  'RATE_LIMIT',
  'TIMEOUT',
  'PROVIDER_5XX',
  'PROVIDER_4XX',
  'AUTH',
  'SCHEMA',
  'BUSINESS',
  'CIRCUIT_OPEN',
  'INTERNAL'
);

CREATE TYPE "LlmAssistCandidateType" AS ENUM (
  'ACCOUNT',
  'CONTACT'
);

CREATE TABLE "LlmAssistExecution" (
  "id" TEXT NOT NULL,
  "executionId" TEXT NOT NULL,
  "assistRunId" TEXT NOT NULL,
  "candidateType" "LlmAssistCandidateType" NOT NULL,
  "candidateId" TEXT NOT NULL,
  "status" "LlmAssistExecutionStatus" NOT NULL DEFAULT 'QUEUED',
  "attemptNumber" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  "provider" TEXT NOT NULL DEFAULT 'openai',
  "modelAlias" TEXT,
  "modelResolved" TEXT,
  "clientRequestId" TEXT,
  "providerRequestId" TEXT,
  "providerResponseId" TEXT,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "latencyMs" INTEGER,
  "failureClass" "LlmAssistFailureClass" NOT NULL DEFAULT 'NONE',
  "failureCode" TEXT,
  "retryEligible" BOOLEAN NOT NULL DEFAULT false,
  "nextRetryAt" TIMESTAMP(3),
  "fallbackUsed" BOOLEAN NOT NULL DEFAULT false,
  "inputTokens" INTEGER,
  "cachedInputTokens" INTEGER,
  "outputTokens" INTEGER,
  "reasoningTokens" INTEGER,
  "totalTokens" INTEGER,
  "promptVersion" TEXT,
  "reviewRequiredReason" TEXT,
  "errorMessageRedacted" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "LlmAssistExecution_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LlmAssistExecution_executionId_key" ON "LlmAssistExecution"("executionId");
CREATE INDEX "LlmAssistExecution_candidateType_candidateId_status_createdAt_idx"
  ON "LlmAssistExecution"("candidateType", "candidateId", "status", "createdAt");
CREATE INDEX "LlmAssistExecution_status_nextRetryAt_idx"
  ON "LlmAssistExecution"("status", "nextRetryAt");

