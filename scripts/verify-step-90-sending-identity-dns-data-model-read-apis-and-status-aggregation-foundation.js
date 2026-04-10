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
    "packages/db/prisma/migrations/20260410024600_step90_sending_identity_dns_data_model_read_apis_and_status_aggregation_foundation/migration.sql";
  const service = "services/api/src/modules/sending-identities/sending-identities.service.ts";
  const controller = "services/api/src/modules/sending-identities/sending-identities.controller.ts";
  const aggregation = "services/api/src/modules/sending-identities/sending-identity-dns-aggregation.ts";
  const dto = "services/api/src/modules/sending-identities/dto/sending-identity-dns-response.dto.ts";
  const webApi = "apps/web-console/src/features/admin/sending-identities/api/create-sending-identities-api.ts";

  [schema, migration, service, controller, aggregation, dto, webApi, "package.json"].forEach(ensureExists);

  ensureContains(schema, "enum SendingIdentityDnsRecordType", "DNS record type enum");
  ensureContains(schema, "enum SendingIdentityDnsRecordPurpose", "DNS record purpose enum");
  ensureContains(schema, "enum SendingIdentityDnsRecordStatus", "DNS record status enum");
  ensureContains(schema, "enum SendingIdentityDnsCheckRunStatus", "DNS check run status enum");
  ensureContains(schema, "model SendingIdentityDnsRecord", "DNS record model");
  ensureContains(schema, "model SendingIdentityDnsCheckRun", "DNS check run model");
  ensureContains(schema, "dnsRecords                 SendingIdentityDnsRecord[]", "SendingIdentity relation to DNS records");
  ensureContains(schema, "dnsCheckRuns               SendingIdentityDnsCheckRun[]", "SendingIdentity relation to DNS check runs");

  ensureContains(migration, "CREATE TABLE IF NOT EXISTS \"SendingIdentityDnsRecord\"", "migration DNS record table");
  ensureContains(migration, "CREATE TABLE IF NOT EXISTS \"SendingIdentityDnsCheckRun\"", "migration DNS check run table");
  ensureContains(migration, "seededFromLegacy", "migration safe backfill markers");

  ensureContains(aggregation, "export function buildSendingIdentityDnsSummary", "DNS summary aggregation helper");
  ensureContains(aggregation, "legacyFallbackUsed", "legacy fallback compatibility output");
  ensureContains(aggregation, "recordBackedConfigured", "record-backed configured flag");

  ensureContains(service, "async listDnsRecords(identityId: string)", "service DNS records read API");
  ensureContains(service, "async listDnsCheckRuns(identityId: string)", "service DNS check-runs read API");
  ensureContains(service, "async getDnsSummary(identityId: string)", "service DNS summary read API");
  ensureContains(service, "buildSendingIdentityDnsSummary", "service aggregation usage");

  ensureContains(controller, "@Get(\":identityId/dns/records\")", "controller DNS records endpoint");
  ensureContains(controller, "@Get(\":identityId/dns/check-runs\")", "controller DNS check-runs endpoint");
  ensureContains(controller, "@Get(\":identityId/dns/summary\")", "controller DNS summary endpoint");

  ensureContains(dto, "export type SendingIdentityDnsSummaryResponse", "DNS summary response contract");
  ensureContains(webApi, "getDnsRecords(identityId: string)", "web API DNS records client");
  ensureContains(webApi, "getDnsCheckRuns(identityId: string)", "web API DNS check-runs client");
  ensureContains(webApi, "getDnsSummary(identityId: string)", "web API DNS summary client");

  ensureContains(
    "package.json",
    "step90:sending-identity-dns-data-model-read-apis-and-status-aggregation-foundation",
    "step90 script wiring"
  );
  ensureContains(
    "package.json",
    "verify:step90-sending-identity-dns-data-model-read-apis-and-status-aggregation-foundation",
    "verify step90 script wiring"
  );

  console.log("verify-step-90-sending-identity-dns-data-model-read-apis-and-status-aggregation-foundation:ok", {
    verified: [schema, migration, service, controller, aggregation, dto, webApi, "package.json"]
  });
}

main();

