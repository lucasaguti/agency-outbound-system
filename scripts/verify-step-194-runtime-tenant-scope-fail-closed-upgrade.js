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
  const workerMain = "services/worker/src/main.ts";
  const packageJson = "package.json";

  [workerMain, packageJson].forEach(ensureExists);

  ensureContains(workerMain, "agency_campaign_requires_client_context", "agency explicit client-bound runtime guard");
  ensureContains(
    workerMain,
    "business_campaign_requires_owner_account_context",
    "business explicit owner-account runtime guard"
  );
  ensureContains(
    workerMain,
    "runtime_tenant_scope_ambiguous_campaign_context",
    "fail-closed ambiguous runtime campaign context guard"
  );
  ensureNotContains(
    workerMain,
    "const inferredAgencyClientId = input.campaignClientId?.trim();",
    "legacy inferred agency client fallback"
  );
  ensureNotContains(
    workerMain,
    "return { campaignType: \"AGENCY\", clientId: inferredAgencyClientId };",
    "legacy inferred agency runtime scope"
  );

  ensureContains(
    packageJson,
    "step194:runtime-tenant-scope-fail-closed-upgrade",
    "step194 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step194-runtime-tenant-scope-fail-closed-upgrade",
    "verify step194 script wiring"
  );

  console.log("verify-step-194-runtime-tenant-scope-fail-closed-upgrade:ok", {
    verified: [workerMain, packageJson]
  });
}

main();

