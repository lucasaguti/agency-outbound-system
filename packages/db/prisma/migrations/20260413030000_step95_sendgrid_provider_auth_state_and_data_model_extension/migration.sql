DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE LOWER(typname) = LOWER('SendingIdentityProviderType')) THEN
    CREATE TYPE "SendingIdentityProviderType" AS ENUM ('NONE', 'SENDGRID');
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE LOWER(typname) = LOWER('SendingIdentityProviderAuthStatus')) THEN
    CREATE TYPE "SendingIdentityProviderAuthStatus" AS ENUM (
      'UNCONFIGURED',
      'PENDING',
      'VERIFIED',
      'FAILED',
      'OVERRIDDEN'
    );
  END IF;
END
$$;

ALTER TABLE "SendingIdentity"
  ADD COLUMN IF NOT EXISTS "providerType" "SendingIdentityProviderType" NOT NULL DEFAULT 'NONE',
  ADD COLUMN IF NOT EXISTS "providerAuthStatus" "SendingIdentityProviderAuthStatus" NOT NULL DEFAULT 'UNCONFIGURED',
  ADD COLUMN IF NOT EXISTS "providerExternalId" TEXT,
  ADD COLUMN IF NOT EXISTS "providerLastCheckedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "providerVerifiedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "providerFailureReasonCode" TEXT,
  ADD COLUMN IF NOT EXISTS "providerMetadata" JSONB;

CREATE TABLE IF NOT EXISTS "SendingIdentityProviderAuthSnapshot" (
  "id" TEXT NOT NULL,
  "sendingIdentityId" TEXT NOT NULL,
  "providerType" "SendingIdentityProviderType" NOT NULL,
  "providerExternalId" TEXT,
  "providerStatus" "SendingIdentityProviderAuthStatus" NOT NULL,
  "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reasonCodes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "payloadEvidence" JSONB,
  "isLatest" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "SendingIdentityProviderAuthSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SendingIdentityProviderAuthSnapshot_sendingIdentityId_observedAt_idx"
  ON "SendingIdentityProviderAuthSnapshot"("sendingIdentityId", "observedAt");

CREATE INDEX IF NOT EXISTS "SendingIdentityProviderAuthSnapshot_sendingIdentityId_isLatest_idx"
  ON "SendingIdentityProviderAuthSnapshot"("sendingIdentityId", "isLatest");

CREATE INDEX IF NOT EXISTS "SendingIdentityProviderAuthSnapshot_providerType_providerStatus_idx"
  ON "SendingIdentityProviderAuthSnapshot"("providerType", "providerStatus");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'SendingIdentityProviderAuthSnapshot_sendingIdentityId_fkey'
      AND table_name = 'SendingIdentityProviderAuthSnapshot'
  ) THEN
    ALTER TABLE "SendingIdentityProviderAuthSnapshot"
      ADD CONSTRAINT "SendingIdentityProviderAuthSnapshot_sendingIdentityId_fkey"
      FOREIGN KEY ("sendingIdentityId") REFERENCES "SendingIdentity"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

