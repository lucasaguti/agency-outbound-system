-- Step 33: LLM control plane runtime admin controls

CREATE TYPE "LlmRuntimeMode" AS ENUM (
  'disabled',
  'mock',
  'live'
);

CREATE TABLE "LlmAssistRuntimeSettings" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "mode" "LlmRuntimeMode" NOT NULL DEFAULT 'mock',
  "provider" TEXT NOT NULL DEFAULT 'openai',
  "primaryModelAlias" TEXT,
  "primaryModelResolved" TEXT,
  "fallbackEnabled" BOOLEAN NOT NULL DEFAULT false,
  "fallbackModel" TEXT,
  "reasoningEffort" TEXT,
  "maxOutputTokens" INTEGER,
  "promptVersion" TEXT,
  "approvedPromptVersions" JSONB,
  "accountAssistEnabled" BOOLEAN NOT NULL DEFAULT true,
  "contactAssistEnabled" BOOLEAN NOT NULL DEFAULT true,
  "forceReviewOnUncertainty" BOOLEAN NOT NULL DEFAULT true,
  "maxInFlight" INTEGER,
  "maxAttempts" INTEGER,
  "dailyBudgetUsd" DOUBLE PRECISION,
  "dailyTokenBudget" INTEGER,
  "perHourRunCap" INTEGER,
  "canaryEnabled" BOOLEAN NOT NULL DEFAULT false,
  "canaryPercent" INTEGER,
  "allowlistClientIds" JSONB,
  "allowlistCampaignIds" JSONB,
  "freezeWrites" BOOLEAN NOT NULL DEFAULT false,
  "killSwitchEnabled" BOOLEAN NOT NULL DEFAULT false,
  "updatedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "LlmAssistRuntimeSettings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LlmAssistRuntimeAuditEvent" (
  "id" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "reason" TEXT,
  "actorPrincipalId" TEXT,
  "actorPrincipalType" TEXT,
  "actorRole" TEXT,
  "requestId" TEXT,
  "beforeState" JSONB,
  "afterState" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "LlmAssistRuntimeAuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LlmAssistRuntimeAuditEvent_action_createdAt_idx"
  ON "LlmAssistRuntimeAuditEvent"("action", "createdAt");

