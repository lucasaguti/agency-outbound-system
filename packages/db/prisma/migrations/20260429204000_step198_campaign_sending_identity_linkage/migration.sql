ALTER TABLE "Campaign"
  ADD COLUMN IF NOT EXISTS "sendingIdentityId" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'Campaign_sendingIdentityId_fkey'
      AND table_name = 'Campaign'
  ) THEN
    ALTER TABLE "Campaign"
      ADD CONSTRAINT "Campaign_sendingIdentityId_fkey"
      FOREIGN KEY ("sendingIdentityId") REFERENCES "SendingIdentity"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS "Campaign_sendingIdentityId_status_idx"
  ON "Campaign"("sendingIdentityId", "status");
