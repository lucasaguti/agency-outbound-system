DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE LOWER(typname) = LOWER('SendingIdentityDnsRecordType')) THEN
    CREATE TYPE "SendingIdentityDnsRecordType" AS ENUM ('TXT', 'CNAME', 'MX', 'A', 'AAAA');
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE LOWER(typname) = LOWER('SendingIdentityDnsRecordPurpose')) THEN
    CREATE TYPE "SendingIdentityDnsRecordPurpose" AS ENUM ('SPF', 'DKIM', 'DMARC', 'RETURN_PATH', 'CUSTOM');
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE LOWER(typname) = LOWER('SendingIdentityDnsRecordStatus')) THEN
    CREATE TYPE "SendingIdentityDnsRecordStatus" AS ENUM (
      'PENDING',
      'PROVISIONED',
      'VERIFIED',
      'FAILED',
      'STALE',
      'MANUAL_REQUIRED'
    );
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE LOWER(typname) = LOWER('SendingIdentityDnsCheckRunStatus')) THEN
    CREATE TYPE "SendingIdentityDnsCheckRunStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'PARTIAL');
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS "SendingIdentityDnsRecord" (
  "id" TEXT NOT NULL,
  "sendingIdentityId" TEXT NOT NULL,
  "recordType" "SendingIdentityDnsRecordType" NOT NULL,
  "purpose" "SendingIdentityDnsRecordPurpose" NOT NULL,
  "host" TEXT NOT NULL,
  "expectedValue" TEXT NOT NULL,
  "providerRecordId" TEXT,
  "status" "SendingIdentityDnsRecordStatus" NOT NULL DEFAULT 'PENDING',
  "lastCheckedAt" TIMESTAMP(3),
  "ttlSeconds" INTEGER,
  "evidence" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "SendingIdentityDnsRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "SendingIdentityDnsCheckRun" (
  "id" TEXT NOT NULL,
  "sendingIdentityId" TEXT NOT NULL,
  "runKey" TEXT,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3),
  "status" "SendingIdentityDnsCheckRunStatus" NOT NULL DEFAULT 'QUEUED',
  "reasonCodes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "resolverOutput" JSONB,
  "initiatedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "SendingIdentityDnsCheckRun_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SendingIdentityDnsRecord_sendingIdentityId_purpose_host_key"
  ON "SendingIdentityDnsRecord"("sendingIdentityId", "purpose", "host");

CREATE INDEX IF NOT EXISTS "SendingIdentityDnsRecord_sendingIdentityId_status_idx"
  ON "SendingIdentityDnsRecord"("sendingIdentityId", "status");

CREATE INDEX IF NOT EXISTS "SendingIdentityDnsRecord_sendingIdentityId_purpose_idx"
  ON "SendingIdentityDnsRecord"("sendingIdentityId", "purpose");

CREATE INDEX IF NOT EXISTS "SendingIdentityDnsRecord_sendingIdentityId_lastCheckedAt_idx"
  ON "SendingIdentityDnsRecord"("sendingIdentityId", "lastCheckedAt");

CREATE INDEX IF NOT EXISTS "SendingIdentityDnsCheckRun_sendingIdentityId_startedAt_idx"
  ON "SendingIdentityDnsCheckRun"("sendingIdentityId", "startedAt");

CREATE INDEX IF NOT EXISTS "SendingIdentityDnsCheckRun_sendingIdentityId_status_idx"
  ON "SendingIdentityDnsCheckRun"("sendingIdentityId", "status");

CREATE INDEX IF NOT EXISTS "SendingIdentityDnsCheckRun_runKey_idx"
  ON "SendingIdentityDnsCheckRun"("runKey");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'SendingIdentityDnsRecord_sendingIdentityId_fkey'
      AND table_name = 'SendingIdentityDnsRecord'
  ) THEN
    ALTER TABLE "SendingIdentityDnsRecord"
      ADD CONSTRAINT "SendingIdentityDnsRecord_sendingIdentityId_fkey"
      FOREIGN KEY ("sendingIdentityId") REFERENCES "SendingIdentity"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'SendingIdentityDnsCheckRun_sendingIdentityId_fkey'
      AND table_name = 'SendingIdentityDnsCheckRun'
  ) THEN
    ALTER TABLE "SendingIdentityDnsCheckRun"
      ADD CONSTRAINT "SendingIdentityDnsCheckRun_sendingIdentityId_fkey"
      FOREIGN KEY ("sendingIdentityId") REFERENCES "SendingIdentity"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

INSERT INTO "SendingIdentityDnsRecord" (
  "id",
  "sendingIdentityId",
  "recordType",
  "purpose",
  "host",
  "expectedValue",
  "status",
  "evidence",
  "createdAt",
  "updatedAt"
)
SELECT
  md5(si.id || ':SPF:' || si."domainName")::text,
  si.id,
  'TXT'::"SendingIdentityDnsRecordType",
  'SPF'::"SendingIdentityDnsRecordPurpose",
  si."domainName",
  'v=spf1 include:sendgrid.net ~all',
  CASE WHEN si."spfStatus" THEN 'VERIFIED'::"SendingIdentityDnsRecordStatus" ELSE 'PENDING'::"SendingIdentityDnsRecordStatus" END,
  jsonb_build_object('seededFromLegacy', true, 'legacyField', 'spfStatus'),
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "SendingIdentity" si
ON CONFLICT ("sendingIdentityId", "purpose", "host") DO NOTHING;

INSERT INTO "SendingIdentityDnsRecord" (
  "id",
  "sendingIdentityId",
  "recordType",
  "purpose",
  "host",
  "expectedValue",
  "status",
  "evidence",
  "createdAt",
  "updatedAt"
)
SELECT
  md5(si.id || ':DKIM:' || si."domainName")::text,
  si.id,
  'CNAME'::"SendingIdentityDnsRecordType",
  'DKIM'::"SendingIdentityDnsRecordPurpose",
  's1._domainkey.' || si."domainName",
  'pending-provider-target.example.invalid',
  CASE WHEN si."dkimStatus" THEN 'VERIFIED'::"SendingIdentityDnsRecordStatus" ELSE 'PENDING'::"SendingIdentityDnsRecordStatus" END,
  jsonb_build_object('seededFromLegacy', true, 'legacyField', 'dkimStatus'),
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "SendingIdentity" si
ON CONFLICT ("sendingIdentityId", "purpose", "host") DO NOTHING;

INSERT INTO "SendingIdentityDnsRecord" (
  "id",
  "sendingIdentityId",
  "recordType",
  "purpose",
  "host",
  "expectedValue",
  "status",
  "evidence",
  "createdAt",
  "updatedAt"
)
SELECT
  md5(si.id || ':DMARC:' || si."domainName")::text,
  si.id,
  'TXT'::"SendingIdentityDnsRecordType",
  'DMARC'::"SendingIdentityDnsRecordPurpose",
  '_dmarc.' || si."domainName",
  'v=DMARC1; p=none; rua=mailto:postmaster@' || si."domainName",
  CASE WHEN si."dmarcStatus" THEN 'VERIFIED'::"SendingIdentityDnsRecordStatus" ELSE 'PENDING'::"SendingIdentityDnsRecordStatus" END,
  jsonb_build_object('seededFromLegacy', true, 'legacyField', 'dmarcStatus'),
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "SendingIdentity" si
ON CONFLICT ("sendingIdentityId", "purpose", "host") DO NOTHING;

