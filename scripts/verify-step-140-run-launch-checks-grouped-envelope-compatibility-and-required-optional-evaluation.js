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

function ensureContainsAny(file, needles, label) {
  const text = read(file);
  if (!needles.some((needle) => text.includes(needle))) {
    throw new Error(`Expected one of ${label} in ${file}`);
  }
}

function main() {
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const packageJson = "package.json";

  [campaignsService, packageJson].forEach(ensureExists);

  // Grouped envelope + compatibility output.
  ensureContains(campaignsService, "const requiredGroups = taxonomy.groups.filter((group) => group.tier === \"REQUIRED\")", "required groups derivation");
  ensureContains(campaignsService, "const optionalGroups = taxonomy.groups.filter((group) => group.tier === \"OPTIONAL\")", "optional groups derivation");
  ensureContains(campaignsService, "const optionalSummary = {", "optional summary structure");
  ensureContains(campaignsService, "const requiredPassed = taxonomy.requiredPassed;", "required passed derivation");
  ensureContains(campaignsService, "passed: requiredPassed", "top-level passed aligned to required semantics");
  ensureContains(campaignsService, "requiredPassed,", "requiredPassed output field");
  ensureContains(campaignsService, "checks,", "legacy checks compatibility output");
  ensureContains(campaignsService, "requiredGroups,", "required groups output field");
  ensureContains(campaignsService, "optionalGroups,", "optional groups output field");
  ensureContains(campaignsService, "optionalSummary,", "optional summary output field");

  // Blocking reason-code context enrichment.
  ensureContains(campaignsService, "launch_check_tier:", "blocking reason tier context");
  ensureContains(campaignsService, "launch_check_category:", "blocking reason category context");
  ensureContains(campaignsService, "launch_check_required_origin:", "blocking reason promotion-origin context");
  ensureContains(campaignsService, "resolveLaunchCheckDefinition", "blocking reason uses taxonomy definition");
  ensureContains(campaignsService, ".filter((check) => (check.tier ? check.tier === \"REQUIRED\" : true))", "blocking extraction required-only focus");

  // Launch-check lifecycle consumers can read richer shape if present.
  ensureContainsAny(
    campaignsService,
    [
      "Array.isArray(launchChecks.taxonomy?.checks) ? launchChecks.taxonomy.checks : launchChecks.checks",
      "const taxonomyChecks = Array.isArray(input.taxonomy?.checks) ? input.taxonomy.checks : []"
    ],
    "taxonomy-aware failure extraction fallback"
  );

  // Script wiring.
  ensureContains(
    packageJson,
    "step140:run-launch-checks-grouped-envelope-compatibility-and-required-optional-evaluation",
    "step140 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step140-run-launch-checks-grouped-envelope-compatibility-and-required-optional-evaluation",
    "verify:step140 script wiring"
  );

  console.log("verify-step-140-run-launch-checks-grouped-envelope-compatibility-and-required-optional-evaluation:ok", {
    verified: [campaignsService, packageJson]
  });
}

main();

