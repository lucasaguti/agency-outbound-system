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
  const policyFile = "services/api/src/modules/campaigns/campaign-launch-policy.ts";
  const packageJson = "package.json";

  [policyFile, packageJson].forEach(ensureExists);

  // Centralized policy contract alignment (no UI duplication).
  ensureContains(policyFile, "export const CAMPAIGN_LAUNCH_POLICY_CONTRACTS", "central policy contract registry");

  // Business default optional governance posture.
  ensureContains(policyFile, "MINIMAL_BUSINESS_LAUNCH", "minimal business contract");
  ensureContains(policyFile, "GUIDED_BUSINESS_LAUNCH", "guided business contract");
  ensureContains(policyFile, "governanceVisibility: \"business_simplified\"", "business simplified visibility metadata");
  ensureContains(policyFile, "governanceVisibility: \"business_guided\"", "business guided visibility metadata");
  ensureContains(policyFile, "defaultOptionalGovernanceCheckKeys", "business optional governance key set metadata");
  ensureContains(policyFile, '"approved_playbook_version"', "optional playbook governance key");
  ensureContains(policyFile, '"approved_sequence_preset"', "optional preset governance key");
  ensureContains(policyFile, '"approved_offer_readiness"', "optional offer governance key");

  // Agency stronger visibility/promotion posture preserved.
  ensureContains(policyFile, "GOVERNED_AGENCY_CLIENT_LAUNCH", "governed agency contract");
  ensureContains(policyFile, "governanceVisibility: \"agency_explicit\"", "agency explicit visibility metadata");
  ensureContains(policyFile, "promotedOptionalCategories", "agency promotion categories");
  ensureContains(policyFile, "promotedOptionalCheckKeys", "agency promotion keys");
  ensureContains(policyFile, '"approved_playbook_version"', "agency-promotable playbook key");
  ensureContains(policyFile, '"approved_sequence_preset"', "agency-promotable preset key");
  ensureContains(policyFile, '"approved_offer_readiness"', "agency-promotable offer key");

  // Promotion still centrally applied by policy helper.
  ensureContains(policyFile, "applyCampaignLaunchPolicyToChecks", "central promotion helper");
  ensureContains(policyFile, "const promoted = check.tier === \"OPTIONAL\" && isPromotedByPolicy(check, resolution)", "promotion rule");

  // Script wiring.
  ensureContains(
    packageJson,
    "step146:business-optional-governance-defaults-and-agency-visibility-policy-alignment",
    "step146 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step146-business-optional-governance-defaults-and-agency-visibility-policy-alignment",
    "verify:step146 script wiring"
  );

  console.log("verify-step-146-business-optional-governance-defaults-and-agency-visibility-policy-alignment:ok", {
    verified: [policyFile, packageJson]
  });
}

main();

