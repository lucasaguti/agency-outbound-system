/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function read(file) {
  return fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
}

function ensureExists(file) {
  if (!fs.existsSync(path.resolve(process.cwd(), file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const text = read(file);
  if (!text.includes(needle)) {
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function ensureNotContains(file, needle, label) {
  const text = read(file);
  if (text.includes(needle)) {
    throw new Error(`Unexpected ${label} in ${file}`);
  }
}

function main() {
  const schemaFile = "packages/db/prisma/schema.prisma";
  const packageJson = "package.json";

  [schemaFile, packageJson].forEach(ensureExists);

  // Explicit first-class ownership account type with distinct naming.
  ensureContains(schemaFile, "enum TenantAccountType {", "TenantAccountType enum");
  ensureContains(schemaFile, "  BUSINESS", "TenantAccountType BUSINESS value");
  ensureContains(schemaFile, "  AGENCY", "TenantAccountType AGENCY value");
  ensureNotContains(schemaFile, "enum AccountType {", "legacy-colliding enum name AccountType");

  // Explicit campaign tenancy type.
  ensureContains(schemaFile, "enum CampaignType {", "CampaignType enum");
  ensureContains(schemaFile, "campaignType               CampaignType?", "Campaign.campaignType field");

  // Campaign nullability groundwork and compatibility relation.
  ensureContains(schemaFile, "clientId                   String?", "Campaign.clientId nullable strategy");
  ensureContains(schemaFile, "client                     Client?", "nullable Campaign.client relation");

  // Transitional/backfill scaffolding notes.
  ensureContains(schemaFile, "Step 132 Phase A", "phase-A migration/backfill scaffolding comment");
  ensureContains(schemaFile, "tenantAccountType            TenantAccountType?", "owner model type field");

  // Ensure legacy ICP/ingestion string usage remains distinct and untouched.
  ensureContains(schemaFile, "model Account {", "Account model exists");
  ensureContains(schemaFile, "accountType            String", "legacy account.accountType string remains");
  ensureContains(schemaFile, "model AccountCandidate {", "AccountCandidate model exists");
  ensureContains(schemaFile, "accountType        String", "legacy accountCandidate.accountType string remains");

  // Package script wiring assertions.
  ensureContains(
    packageJson,
    "step132:account-type-and-campaign-type-schema-migration-groundwork",
    "step132 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step132-account-type-and-campaign-type-schema-migration-groundwork",
    "verify:step132 script wiring"
  );

  console.log("verify-step-132-account-type-and-campaign-type-schema-migration-groundwork:ok", {
    verified: [schemaFile, packageJson]
  });
}

main();

