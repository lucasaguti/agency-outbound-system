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
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function main() {
  const policyFile = "services/api/src/modules/campaigns/campaign-tenancy-policy.ts";
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const createDto = "services/api/src/modules/campaigns/dto/create-campaign.dto.ts";
  const updateDto = "services/api/src/modules/campaigns/dto/update-campaign.dto.ts";
  const packageJson = "package.json";

  [policyFile, campaignsService, createDto, updateDto, packageJson].forEach(ensureExists);

  // Authoritative tenancy policy component and helpers.
  ensureContains(policyFile, "export interface CampaignTenancyDecision", "CampaignTenancyDecision interface");
  ensureContains(policyFile, "export function evaluateCampaignTenancyDecision", "decision helper");
  ensureContains(policyFile, "export function assertAllowedCampaignOwnership", "ownership assert helper");
  ensureContains(policyFile, "export function assertCampaignClientBindingRules", "client binding assert helper");
  ensureContains(policyFile, "business_account_cannot_create_agency_campaign", "business-agency restriction reason code");
  ensureContains(policyFile, "business_campaign_must_not_bind_client", "business client binding reason code");
  ensureContains(policyFile, "agency_campaign_requires_client_context", "agency client binding reason code");

  // Service-layer integration for create/update and client-scope checks.
  ensureContains(campaignsService, "resolveCampaignTypeForPolicy", "campaign type resolution usage");
  ensureContains(campaignsService, "assertAllowedCampaignOwnership", "ownership policy usage");
  ensureContains(campaignsService, "assertCampaignClientBindingRules", "binding policy usage");
  ensureContains(campaignsService, "assertCampaignClientScopeRules", "client scope policy helper");
  ensureContains(campaignsService, "business_campaign_not_in_client_scope", "business scope block code");
  ensureContains(campaignsService, "agency_campaign_client_scope_mismatch", "agency scope mismatch code");

  // DTO readiness for explicit campaign type contract.
  ensureContainsAny(
    createDto,
    ["campaignType?: CampaignType", "campaignType!: CampaignType"],
    "create DTO campaignType field"
  );
  ensureContains(updateDto, "campaignType?: CampaignType", "update DTO campaignType field");

  // Script wiring.
  ensureContains(
    packageJson,
    "step133:account-campaign-combination-policy-and-conditional-client-scope-rules",
    "step133 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step133-account-campaign-combination-policy-and-conditional-client-scope-rules",
    "verify:step133 script wiring"
  );

  console.log("verify-step-133-account-campaign-combination-policy-and-conditional-client-scope-rules:ok", {
    verified: [policyFile, campaignsService, createDto, updateDto, packageJson]
  });
}

main();

