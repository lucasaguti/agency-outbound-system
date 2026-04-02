/* eslint-disable no-console */

const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();

function fail(message) {
  throw new Error(message);
}

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), "utf8");
}

function ensureExists(file) {
  if (!fs.existsSync(path.join(ROOT, file))) {
    fail(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const content = read(file);
  if (!content.includes(needle)) {
    fail(`${label} missing in ${file}: expected '${needle}'`);
  }
}

function main() {
  const requiredFiles = [
    "services/api/src/modules/outbound-composition/composition-safeguard.service.ts",
    "services/api/src/modules/outbound-composition/fact-usage-guard.service.ts",
    "services/api/src/modules/outbound-composition/claim-policy-guard.service.ts",
    "services/api/src/modules/outbound-composition/fallback-decision.service.ts"
  ];

  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains(
    "packages/db/prisma/schema.prisma",
    "allowDeterministicFallback",
    "Campaign minimum safeguard policy field"
  );
  ensureContains(
    "packages/db/prisma/schema.prisma",
    "reviewReason",
    "Composition run review reason persistence"
  );

  ensureContains(
    "services/api/src/modules/outbound-composition/candidate-composition.service.ts",
    '"review_required"',
    "Review-required event taxonomy"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/candidate-composition.service.ts",
    '"claim_blocked"',
    "Claim-blocked event taxonomy"
  );

  ensureContains(
    "services/worker/src/main.ts",
    "composition_review_required",
    "Worker review-required send gate"
  );

  console.log("step56-composition-safeguards-fact-gating-fallbacks-and-review-controls:ok", {
    requiredFiles: requiredFiles.length,
    verified: ["safeguard_services", "policy_fields", "review_routing", "event_taxonomy"]
  });
}

main();

