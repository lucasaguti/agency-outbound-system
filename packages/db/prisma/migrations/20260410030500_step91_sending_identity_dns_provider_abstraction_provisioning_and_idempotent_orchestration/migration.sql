DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE LOWER(typname) = LOWER('SendingIdentityDnsProviderMode')) THEN
    CREATE TYPE "SendingIdentityDnsProviderMode" AS ENUM ('MANUAL', 'CLOUDFLARE', 'ROUTE53');
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE LOWER(typname) = LOWER('SendingIdentityDnsProvisioningStatus')) THEN
    CREATE TYPE "SendingIdentityDnsProvisioningStatus" AS ENUM (
      'REQUESTED',
      'RUNNING',
      'COMPLETED',
      'PARTIAL',
      'FAILED',
      'MANUAL_REQUIRED'
    );
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS "SendingIdentityDnsProvisioningSession" (
  "id" TEXT NOT NULL,
  "sendingIdentityId" TEXT NOT NULL,
  "providerMode" "SendingIdentityDnsProviderMode" NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "status" "SendingIdentityDnsProvisioningStatus" NOT NULL DEFAULT 'REQUESTED',
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3),
  "providerWorkflowId" TEXT,
  "reasonCodes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "metadata" JSONB,
  "evidence" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "SendingIdentityDnsProvisioningSession_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SendingIdentityDnsProvisioningSession_sendingIdentityId_idempotencyKey_key"
  ON "SendingIdentityDnsProvisioningSession"("sendingIdentityId", "idempotencyKey");

CREATE INDEX IF NOT EXISTS "SendingIdentityDnsProvisioningSession_sendingIdentityId_createdAt_idx"
  ON "SendingIdentityDnsProvisioningSession"("sendingIdentityId", "createdAt");

CREATE INDEX IF NOT EXISTS "SendingIdentityDnsProvisioningSession_sendingIdentityId_status_idx"
  ON "SendingIdentityDnsProvisioningSession"("sendingIdentityId", "status");

CREATE INDEX IF NOT EXISTS "SendingIdentityDnsProvisioningSession_providerMode_idx"
  ON "SendingIdentityDnsProvisioningSession"("providerMode");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'SendingIdentityDnsProvisioningSession_sendingIdentityId_fkey'
      AND table_name = 'SendingIdentityDnsProvisioningSession'
  ) THEN
    ALTER TABLE "SendingIdentityDnsProvisioningSession"
      ADD CONSTRAINT "SendingIdentityDnsProvisioningSession_sendingIdentityId_fkey"
      FOREIGN KEY ("sendingIdentityId") REFERENCES "SendingIdentity"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

