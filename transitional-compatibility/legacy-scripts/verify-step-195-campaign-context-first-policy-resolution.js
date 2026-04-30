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
  const packageJson = "package.json";

  [launchPolicy, packageJson].forEach(ensureExists);

  ensureContains(launchPolicy, "const campaignContext = input.campaignType;", "campaign context first marker");
  ensureContains(
    launchPolicy,
    "Campaign-context-first routing:",
    "campaign-context-first resolution strategy comment"
  );
  ensureContains(
    launchPolicy,
    "if (campaignContext === \"BUSINESS\")",
    "business campaign context primary branch"
  );
  ensureContains(
    launchPolicy,
    "if (campaignContext === \"AGENCY\")",
    "agency campaign context primary branch"
  );
  ensureContains(
    launchPolicy,
    "if (input.accountType === \"AGENCY\")",
    "account overlay branch after campaign-context branches"
  );
  ensureContains(
    launchPolicy,
    "canApplyOverrideForCampaignContext",
    "explicit override preserved with campaign-context guardrail"
  );
  ensureContains(
    launchPolicy,
    "return campaignContext === \"AGENCY\" ? \"GOVERNED_AGENCY_CLIENT_LAUNCH\" : \"MINIMAL_BUSINESS_LAUNCH\";",
    "mismatched override fallback by campaign context"
  );

  ensureContains(packageJson, "step195:campaign-context-first-policy-resolution", "step195 script wiring");
  ensureContains(
    packageJson,
    "verify:step195-campaign-context-first-policy-resolution",
    "verify step195 script wiring"
  );

  console.log("verify-step-195-campaign-context-first-policy-resolution:ok", {
    verified: [launchPolicy, packageJson]
  });
}

main();

