-- Step 92: extend DNS record status enum with UNAVAILABLE for resolver outages/unreachable states
ALTER TYPE "SendingIdentityDnsRecordStatus" ADD VALUE IF NOT EXISTS 'UNAVAILABLE';

