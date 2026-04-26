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
  const policyFile = "services/api/src/modules/campaigns/campaign-tenancy-policy.ts";
  const packageJson = "package.json";

  [policyFile, packageJson].forEach(ensureExists);

  ensureContains(policyFile, "export interface ClientLayerAvailabilityInput", "client-layer availability input contract");
  ensureContains(policyFile, "export interface ClientLayerAvailabilityDecision", "client-layer availability decision contract");
  ensureContains(policyFile, "export function evaluateClientLayerAvailability", "client-layer availability evaluator");
  ensureContains(policyFile, "export function assertAgencyOnlyClientLayerAccess", "agency-only client-layer assert helper");
  ensureContains(policyFile, "export function isClientLayerEnabledForCampaignContext", "campaign-context client-layer helper");

  ensureContains(policyFile, "business_account_has_no_client_layer_v15", "business boundary reason code");
  ensureContains(policyFile, "business_context_must_not_bind_client_layer", "business client-binding exclusion reason code");
  ensureContains(policyFile, "agency_owner_business_campaign_has_no_client_layer", "agency-owner business-campaign exclusion reason code");
  ensureContains(policyFile, "client_principal_requires_agency_ownership", "client principal agency-only rule");
  ensureContains(policyFile, "allowsWeeklySummaryClientLane", "weekly-summary lane availability output");
  ensureContains(policyFile, "allowsClientPortal", "client-portal availability output");

  ensureContains(
    packageJson,
    "step156:agency-only-client-layer-policy-boundaries-and-tenancy-enforcement",
    "step156 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step156-agency-only-client-layer-policy-boundaries-and-tenancy-enforcement",
    "verify:step156 script wiring"
  );

  console.log("verify-step-156-agency-only-client-layer-policy-boundaries-and-tenancy-enforcement:ok", {
    verified: [policyFile, packageJson]
  });
}

main();

