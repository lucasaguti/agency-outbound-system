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
    "packages/db/prisma/migrations/20260413030000_step95_sendgrid_provider_auth_state_and_data_model_extension/migration.sql";
  const service = "services/api/src/modules/sending-identities/sending-identities.service.ts";
  const providerAggregation = "services/api/src/modules/sending-identities/sending-identity-provider-auth-aggregation.ts";
  const dnsResponseDto = "services/api/src/modules/sending-identities/dto/sending-identity-dns-response.dto.ts";

  [schema, migration, service, providerAggregation, dnsResponseDto, "package.json"].forEach(ensureExists);

  ensureContains(schema, "enum SendingIdentityProviderType", "provider type enum");
  ensureContains(schema, "enum SendingIdentityProviderAuthStatus", "provider auth status enum");
  ensureContains(schema, "providerType", "provider type field on SendingIdentity");
  ensureContains(schema, "providerAuthStatus", "provider auth status field on SendingIdentity");
  ensureContains(schema, "model SendingIdentityProviderAuthSnapshot", "provider auth snapshot model");

  ensureContains(migration, "CREATE TYPE \"SendingIdentityProviderType\"", "provider type migration enum");
  ensureContains(migration, "CREATE TYPE \"SendingIdentityProviderAuthStatus\"", "provider auth status migration enum");
  ensureContains(migration, "CREATE TABLE IF NOT EXISTS \"SendingIdentityProviderAuthSnapshot\"", "provider snapshot migration table");

  ensureContains(providerAggregation, "buildSendingIdentityProviderSummary", "provider summary builder");
  ensureContains(providerAggregation, "providerReady", "provider ready projection");
  ensureContains(providerAggregation, "providerEvidenceAvailable", "provider evidence projection");

  ensureContains(service, "inferProviderType", "provider type inference method");
  ensureContains(service, "providerAuthStatus: \"UNCONFIGURED\"", "create default provider auth status");
  ensureContains(service, "providerSummary: buildSendingIdentityProviderSummary", "identity read projection provider summary");
  ensureContains(service, "provider: buildSendingIdentityProviderSummary", "dns summary provider projection");

  ensureContains(dnsResponseDto, "provider:", "dns response provider summary shape");
  ensureContains(dnsResponseDto, "providerAuthStatus", "dns response provider auth field");

  ensureContains(
    "package.json",
    "step95:sendgrid-provider-auth-state-and-data-model-extension",
    "step95 script wiring"
  );
  ensureContains(
    "package.json",
    "verify:step95-sendgrid-provider-auth-state-and-data-model-extension",
    "verify step95 script wiring"
  );

  console.log("verify-step-95-sendgrid-provider-auth-state-and-data-model-extension:ok", {
    verified: [schema, migration, service, providerAggregation, dnsResponseDto, "package.json"]
  });
}

main();

