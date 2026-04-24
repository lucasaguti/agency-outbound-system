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
  const taxonomyFile = "services/api/src/modules/campaigns/launch-check-taxonomy.ts";
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const packageJson = "package.json";

  [policyFile, taxonomyFile, campaignsService, packageJson].forEach(ensureExists);

  // Contract model + example profiles.
  ensureContains(policyFile, "export type CampaignLaunchPolicyContractId", "policy contract id type");
  ensureContains(policyFile, "MINIMAL_BUSINESS_LAUNCH", "minimal business profile");
  ensureContains(policyFile, "GUIDED_BUSINESS_LAUNCH", "guided business profile");
  ensureContains(policyFile, "GOVERNED_AGENCY_CLIENT_LAUNCH", "governed agency profile");
  ensureContains(policyFile, "requiredCategories", "required categories contract field");
  ensureContains(policyFile, "optionalCategories", "optional categories contract field");
  ensureContains(policyFile, "promotedOptionalCategories", "promoted optional categories field");
  ensureContains(policyFile, "promotedOptionalCheckKeys", "promoted optional checks field");
  ensureContains(policyFile, "campaignTypeGuard", "campaign-type specific contract rule");
  ensureContains(policyFile, "launchRigor", "launch rigor metadata");
  ensureContains(policyFile, "evidenceVerbosity", "evidence verbosity metadata");

  // Central resolver + promotion rule.
  ensureContains(policyFile, "export function resolveCampaignLaunchPolicyContract", "central policy resolver");
  ensureContains(policyFile, "function resolveContractId", "contract selector function");
  ensureContains(policyFile, "export function applyCampaignLaunchPolicyToChecks", "optional-to-required promotion function");
  ensureContains(policyFile, "check.tier === \"OPTIONAL\"", "optional tier promotion condition");
  ensureContains(policyFile, "promotedOptionalCheckKeys.includes(check.key)", "check-key promotion rule");
  ensureContains(policyFile, "promotedOptionalCategories.includes(check.category)", "category promotion rule");

  // Service integration and compatibility.
  ensureContains(campaignsService, "resolveCampaignLaunchPolicyContract", "campaign service policy resolver integration");
  ensureContains(campaignsService, "applyCampaignLaunchPolicyToChecks", "campaign service promotion integration");
  ensureContains(campaignsService, "const policyResolution = resolveCampaignLaunchPolicyContract", "policy resolution in launch checks");
  ensureContains(campaignsService, "const policyChecks = applyCampaignLaunchPolicyToChecks", "policy application in launch checks");
  ensureContains(campaignsService, "checks,", "legacy flat checks output compatibility");
  ensureContains(campaignsService, "policyContract", "resolved policy output exposure");

  // Script wiring.
  ensureContains(
    packageJson,
    "step139:campaign-policy-contract-resolver-and-optional-to-required-promotion-rules",
    "step139 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step139-campaign-policy-contract-resolver-and-optional-to-required-promotion-rules",
    "verify:step139 script wiring"
  );

  console.log("verify-step-139-campaign-policy-contract-resolver-and-optional-to-required-promotion-rules:ok", {
    verified: [policyFile, taxonomyFile, campaignsService, packageJson]
  });
}

main();

