DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE LOWER(typname) = LOWER('LeadMaterializationSurface')) THEN
    CREATE TYPE "LeadMaterializationSurface" AS ENUM ('SANDBOX', 'LIVE_LAUNCH');
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE LOWER(typname) = LOWER('LeadMaterializationRunStatus')) THEN
    CREATE TYPE "LeadMaterializationRunStatus" AS ENUM ('COMPLETED_CANONICAL', 'COMPLETED_PROJECTED', 'BLOCKED', 'FAILED');
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS "LeadMaterializationRun" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "surface" "LeadMaterializationSurface" NOT NULL,
  "status" "LeadMaterializationRunStatus" NOT NULL,
  "requestedBy" TEXT,
  "reasonCodes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "policySnapshot" JSONB NOT NULL,
  "provenanceSummary" JSONB,
  "qualityGateSummary" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "LeadMaterializationRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "LeadMaterializationRun_campaignId_createdAt_idx"
  ON "LeadMaterializationRun"("campaignId", "createdAt");

CREATE INDEX IF NOT EXISTS "LeadMaterializationRun_surface_status_createdAt_idx"
  ON "LeadMaterializationRun"("surface", "status", "createdAt");

CREATE TABLE IF NOT EXISTS "LeadMaterializationRunItem" (
  "id" TEXT NOT NULL,
  "runId" TEXT NOT NULL,
  "contactId" TEXT,
  "sourcePath" TEXT NOT NULL,
  "confidence" DOUBLE PRECISION,
  "sendabilityStatus" TEXT,
  "provenanceJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "LeadMaterializationRunItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "LeadMaterializationRunItem_runId_createdAt_idx"
  ON "LeadMaterializationRunItem"("runId", "createdAt");

CREATE INDEX IF NOT EXISTS "LeadMaterializationRunItem_contactId_idx"
  ON "LeadMaterializationRunItem"("contactId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'LeadMaterializationRun_campaignId_fkey'
      AND table_name = 'LeadMaterializationRun'
  ) THEN
    ALTER TABLE "LeadMaterializationRun"
      ADD CONSTRAINT "LeadMaterializationRun_campaignId_fkey"
      FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'LeadMaterializationRunItem_runId_fkey'
      AND table_name = 'LeadMaterializationRunItem'
  ) THEN
    ALTER TABLE "LeadMaterializationRunItem"
      ADD CONSTRAINT "LeadMaterializationRunItem_runId_fkey"
      FOREIGN KEY ("runId") REFERENCES "LeadMaterializationRun"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'LeadMaterializationRunItem_contactId_fkey'
      AND table_name = 'LeadMaterializationRunItem'
  ) THEN
    ALTER TABLE "LeadMaterializationRunItem"
      ADD CONSTRAINT "LeadMaterializationRunItem_contactId_fkey"
      FOREIGN KEY ("contactId") REFERENCES "Contact"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;

