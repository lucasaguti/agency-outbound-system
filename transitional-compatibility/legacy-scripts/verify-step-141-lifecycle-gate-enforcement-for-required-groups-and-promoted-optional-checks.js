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

function main() {
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const packageJson = "package.json";

  [campaignsService, packageJson].forEach(ensureExists);

  // Lifecycle gates should rely on required/promoted-required evaluation helper.
  ensureContains(campaignsService, "const gateEvaluation = this.evaluateLifecycleGateBlocking(launchChecks);", "lifecycle gate helper usage");
  ensureContains(campaignsService, "if (gateEvaluation.blocked)", "lifecycle gate blocking condition");
  ensureContains(campaignsService, "failedRequiredGroups", "required group failure payload");
  ensureContains(campaignsService, "failedPromotedChecks", "promoted optional failure payload");
  ensureContains(campaignsService, "failedRequiredChecks", "required check failure payload");
  ensureContains(campaignsService, "requiredPassed", "required passed payload field");
  ensureContains(campaignsService, "compatibilityPassed", "compatibility pass payload field");
  ensureContains(campaignsService, "failedChecks: gateEvaluation.compatibilityFailedChecks", "legacy failure compatibility payload");

  // Centralized helper semantics.
  ensureContains(campaignsService, "private evaluateLifecycleGateBlocking", "central lifecycle gate evaluation helper");
  ensureContains(campaignsService, "const requiredChecks = taxonomyChecks.filter((check) => !check.passed && check.tier === \"REQUIRED\")", "required-check blocking baseline");
  ensureContains(campaignsService, "const failedPromotedChecks = requiredChecks.filter(", "promoted optional detection");
  ensureContains(campaignsService, "resolveLaunchCheckDefinition(check.key).tier === \"OPTIONAL\"", "promoted optional origin detection");
  ensureContains(campaignsService, "const blocked = !requiredPassed || failedRequiredGroups.length > 0 || failedPromotedChecks.length > 0;", "required/promoted-required blocking rule");

  // Script wiring.
  ensureContains(
    packageJson,
    "step141:lifecycle-gate-enforcement-for-required-groups-and-promoted-optional-checks",
    "step141 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step141-lifecycle-gate-enforcement-for-required-groups-and-promoted-optional-checks",
    "verify:step141 script wiring"
  );

  console.log("verify-step-141-lifecycle-gate-enforcement-for-required-groups-and-promoted-optional-checks:ok", {
    verified: [campaignsService, packageJson]
  });
}

main();

