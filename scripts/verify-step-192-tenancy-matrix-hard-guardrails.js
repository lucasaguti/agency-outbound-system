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
  const tenancyPolicy = "services/api/src/modules/campaigns/campaign-tenancy-policy.ts";
  const launchPolicy = "services/api/src/modules/campaigns/campaign-launch-policy.ts";
  const packageJson = "package.json";

  [tenancyPolicy, launchPolicy, packageJson].forEach(ensureExists);

  ensureContains(tenancyPolicy, "owner_account_type_required", "fail-closed ambiguous ownership reason code");
  ensureContains(tenancyPolicy, "return null;", "no silent owner-account fallback in normalizer");
  ensureNotContains(
    tenancyPolicy,
    "return ownerAccountType ?? TenantAccountType.AGENCY;",
    "legacy default-to-agency ownership fallback"
  );
  ensureContains(
    tenancyPolicy,
    "business_account_cannot_create_agency_campaign",
    "business-to-agency invalid matrix rule"
  );
  ensureContains(
    tenancyPolicy,
    "business_campaign_must_not_bind_client",
    "business campaign forced client-bound posture rejection"
  );
  ensureContains(
    tenancyPolicy,
    "agency_campaign_requires_client_context",
    "agency campaign requires client context rule"
  );

  ensureContains(
    launchPolicy,
    "if (!input.accountType)",
    "policy resolver ambiguous account fail-closed handling"
  );
  ensureNotContains(
    launchPolicy,
    "(typeof input.clientId === \"string\" && input.clientId.trim().length > 0)",
    "policy overreach inferring agency posture from clientId"
  );

  ensureContains(packageJson, "step192:tenancy-matrix-hard-guardrails", "step192 script wiring");
  ensureContains(
    packageJson,
    "verify:step192-tenancy-matrix-hard-guardrails",
    "verify step192 script wiring"
  );

  console.log("verify-step-192-tenancy-matrix-hard-guardrails:ok", {
    verified: [tenancyPolicy, launchPolicy, packageJson]
  });
}

main();

