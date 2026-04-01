ALTER TABLE "ResearchRun"
  ADD COLUMN IF NOT EXISTS "geoVerificationPromptVersion" TEXT,
  ADD COLUMN IF NOT EXISTS "outputSchemaVersion" TEXT,
  ADD COLUMN IF NOT EXISTS "confidenceSchemaVersion" TEXT,
  ADD COLUMN IF NOT EXISTS "structuredOutputStatus" TEXT,
  ADD COLUMN IF NOT EXISTS "contractValidationStatus" TEXT,
  ADD COLUMN IF NOT EXISTS "contractFailureReason" TEXT;

