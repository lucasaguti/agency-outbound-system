/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function ensureExists(file) {
  if (!fs.existsSync(path.resolve(process.cwd(), file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const text = fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
  if (!text.includes(needle)) {
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function main() {
  const schema = "packages/db/prisma/schema.prisma";
  const migration =
    "packages/db/prisma/migrations/20260410040000_step92_sending_identity_dns_verification_engine_async_polling_and_record_evidence/migration.sql";
  const contracts = "packages/contracts/src/index.ts";
  const env = "packages/config/src/env.ts";
  const verificationService = "services/api/src/modules/sending-identities/sending-identity-dns-verification.service.ts";
  const schedulerService = "services/api/src/modules/sending-identities/sending-identity-dns-verification.scheduler.ts";
  const controller = "services/api/src/modules/sending-identities/sending-identities.controller.ts";
  const moduleFile = "services/api/src/modules/sending-identities/sending-identities.module.ts";
  const schedulerMain = "services/scheduler/src/main.ts";
  const workerMain = "services/worker/src/main.ts";
  const webApi = "apps/web-console/src/features/admin/sending-identities/api/create-sending-identities-api.ts";

  [
    schema,
    migration,
    contracts,
    env,
    verificationService,
    schedulerService,
    controller,
    moduleFile,
    schedulerMain,
    workerMain,
    webApi,
    "package.json"
  ].forEach(ensureExists);

  ensureContains(schema, "UNAVAILABLE", "UNAVAILABLE DNS record status enum value");
  ensureContains(migration, "ALTER TYPE \"SendingIdentityDnsRecordStatus\" ADD VALUE IF NOT EXISTS 'UNAVAILABLE'", "enum migration for UNAVAILABLE");

  ensureContains(contracts, "SENDING_IDENTITY_DNS_VERIFICATION:", "dns verification queue name");
  ensureContains(contracts, "ENQUEUE_SENDING_IDENTITY_DNS_VERIFICATION:", "dns enqueue job name");
  ensureContains(contracts, "PROCESS_SENDING_IDENTITY_DNS_VERIFICATION:", "dns process job name");

  ensureContains(env, "SENDING_IDENTITY_DNS_INTERNAL_TOKEN", "dns internal worker token");
  ensureContains(env, "SCHEDULER_DNS_VERIFICATION_CRON", "dns scheduler cron env");

  ensureContains(verificationService, "async verifyRecords(", "verification service method");
  ensureContains(verificationService, "ttl_not_elapsed", "ttl-aware reason code");
  ensureContains(verificationService, "resolver_unavailable", "resolver unavailable reason code");
  ensureContains(verificationService, "provider_evidence_stale", "provider evidence stale reason code");
  ensureContains(verificationService, "sendingIdentityDnsCheckRun", "check-run persistence");
  ensureContains(verificationService, "updateCoarseStatuses", "coarse status synchronization");

  ensureContains(schedulerService, "enqueueNeededVerifications", "verification scheduler orchestration");
  ensureContains(schedulerService, "PROCESS_SENDING_IDENTITY_DNS_VERIFICATION", "scheduler queue enqueue target");

  ensureContains(controller, "@Post(\":identityId/dns/verify\")", "admin manual verify endpoint");
  ensureContains(controller, "@Post(\"internal/dns/verify\")", "worker internal verify endpoint");
  ensureContains(controller, "@Post(\"internal/dns/enqueue-verification\")", "worker internal enqueue endpoint");
  ensureContains(moduleFile, "SendingIdentityDnsVerificationService", "module provider wiring for verification service");

  ensureContains(schedulerMain, "SCHEDULER_DNS_VERIFICATION_CRON", "scheduler dns cron wiring");
  ensureContains(schedulerMain, "QUEUE_NAMES.SENDING_IDENTITY_DNS_VERIFICATION", "scheduler dns queue wiring");
  ensureContains(schedulerMain, "JOB_NAMES.ENQUEUE_SENDING_IDENTITY_DNS_VERIFICATION", "scheduler enqueue job wiring");

  ensureContains(workerMain, "QUEUE_NAMES.SENDING_IDENTITY_DNS_VERIFICATION", "worker dns queue wiring");
  ensureContains(workerMain, "JOB_NAMES.PROCESS_SENDING_IDENTITY_DNS_VERIFICATION", "worker process job wiring");
  ensureContains(workerMain, "x-sending-identity-dns-token", "worker internal token header usage");

  ensureContains(webApi, "verifyDns(identityId: string", "web-console dns verify api call");

  ensureContains(
    "package.json",
    "step92:sending-identity-dns-verification-engine-async-polling-and-record-evidence",
    "step92 script wiring"
  );
  ensureContains(
    "package.json",
    "verify:step92-sending-identity-dns-verification-engine-async-polling-and-record-evidence",
    "verify step92 script wiring"
  );

  console.log("verify-step-92-sending-identity-dns-verification-engine-async-polling-and-record-evidence:ok", {
    verified: [
      schema,
      migration,
      contracts,
      env,
      verificationService,
      schedulerService,
      controller,
      moduleFile,
      schedulerMain,
      workerMain,
      webApi,
      "package.json"
    ]
  });
}

main();

