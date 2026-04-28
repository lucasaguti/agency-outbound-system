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
  const launchPolicy = "services/api/src/modules/campaigns/campaign-launch-policy.ts";
  const campaignsApi = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const packageJson = "package.json";

  [launchPolicy, campaignsApi, packageJson].forEach(ensureExists);

  ensureContains(launchPolicy, "type LeadReadinessMode =", "lead-readiness mode type");
  ensureContains(launchPolicy, "CANONICAL_ONLY", "canonical-only lead-readiness mode");
  ensureContains(launchPolicy, "CANDIDATE_ONLY", "candidate-only lead-readiness mode");
  ensureContains(launchPolicy, "CANONICAL_OR_CANDIDATE", "canonical-or-candidate lead-readiness mode");
  ensureContains(launchPolicy, "CANDIDATE_FIRST_BUSINESS_LAUNCH", "candidate-first business contract id");
  ensureContains(launchPolicy, "campaignTypeGuard: \"BUSINESS\"", "business-only guard for candidate-first contract");
  ensureContains(launchPolicy, "leadReadinessMode: \"CANONICAL_OR_CANDIDATE\"", "candidate-first lead-readiness metadata");
  ensureContains(launchPolicy, "rolloutEligibility: \"business_opt_in_only\"", "candidate-first rollout eligibility metadata");
  ensureContains(launchPolicy, "visibilityNotes", "contract visibility note metadata");
  ensureContains(launchPolicy, "observabilityTags", "contract observability tags metadata");

  ensureContains(launchPolicy, "MINIMAL_BUSINESS_LAUNCH", "existing minimal business contract retained");
  ensureContains(launchPolicy, "GUIDED_BUSINESS_LAUNCH", "existing guided business contract retained");
  ensureContains(launchPolicy, "GOVERNED_AGENCY_CLIENT_LAUNCH", "existing governed agency contract retained");

  ensureContains(campaignsApi, "leadReadinessMode?: \"CANONICAL_ONLY\" | \"CANDIDATE_ONLY\" | \"CANONICAL_OR_CANDIDATE\";", "frontend policy metadata typing for lead-readiness mode");
  ensureContains(campaignsApi, "rolloutEligibility?: \"default\" | \"business_opt_in_only\";", "frontend policy metadata typing for rollout eligibility");

  ensureContains(packageJson, "step180:candidate-first-business-policy-contract-and-lane-mode-foundation", "step180 script wiring");
  ensureContains(
    packageJson,
    "verify:step180-candidate-first-business-policy-contract-and-lane-mode-foundation",
    "verify step180 script wiring"
  );

  console.log("verify-step-180-candidate-first-business-policy-contract-and-lane-mode-foundation:ok", {
    verified: [launchPolicy, campaignsApi, packageJson]
  });
}

main();

