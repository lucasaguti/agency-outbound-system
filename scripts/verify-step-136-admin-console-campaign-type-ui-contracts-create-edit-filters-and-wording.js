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
  const campaignsApi = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const campaignCreateScreen = "apps/web-console/src/features/admin/campaigns/campaign-create-screen.tsx";
  const campaignDetailScreen = "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx";
  const campaignsListScreen = "apps/web-console/src/features/admin/campaigns/campaigns-list-screen.tsx";
  const authTypes = "apps/web-console/src/lib/auth/types.ts";
  const authClaims = "apps/web-console/src/lib/auth/claims.ts";
  const packageJson = "package.json";

  [
    campaignsApi,
    campaignCreateScreen,
    campaignDetailScreen,
    campaignsListScreen,
    authTypes,
    authClaims,
    packageJson
  ].forEach(ensureExists);

  // Campaign API client contract.
  ensureContains(campaignsApi, 'campaignType: "BUSINESS" | "AGENCY";', "campaign create campaignType contract");
  ensureContains(campaignsApi, "clientId?: string;", "campaign create conditional clientId contract");
  ensureContains(campaignsApi, "clientId?: string | null;", "campaign update nullable clientId contract");

  // Create flow behavior + agency/business wording.
  ensureContains(campaignCreateScreen, 'const CAMPAIGN_TYPES = ["BUSINESS", "AGENCY"] as const;', "campaign type options");
  ensureContains(campaignCreateScreen, "allowedCampaignTypes", "account-type aware campaign type options");
  ensureContains(campaignCreateScreen, "clientId: campaignType === \"AGENCY\" ? clientId : undefined", "conditional client payload on create");
  ensureContains(campaignCreateScreen, "Business campaign: self-prospecting workflow", "business flow wording");
  ensureContains(campaignCreateScreen, "Agency campaign: client-facing workflow", "agency flow wording");

  // Edit flow behavior.
  ensureContains(campaignDetailScreen, "campaignType,", "campaign update payload includes campaignType");
  ensureContains(campaignDetailScreen, "clientId: campaignType === \"AGENCY\" ? clientBindingInput || null : null", "conditional client payload on edit");
  ensureContains(campaignDetailScreen, "Client scope id (required for AGENCY)", "edit wording for conditional client scope");

  // List/filter and ownership wording.
  ensureContains(campaignsListScreen, "campaignTypeFilter", "campaign type filter state");
  ensureContains(campaignsListScreen, "Campaign type", "campaign type filter label");
  ensureContains(campaignsListScreen, "business-owned and client-facing agency campaigns", "campaign list wording update");
  ensureContains(campaignsListScreen, "clientScope:", "client ownership wording replacement");

  // Session claim contract support for ownership account type.
  ensureContains(authTypes, 'ownershipAccountType?: "BUSINESS" | "AGENCY";', "session ownership account type");
  ensureContains(authClaims, "payload.ownershipAccountType === \"BUSINESS\" || payload.ownershipAccountType === \"AGENCY\"", "ownership claim parsing");

  // Script wiring.
  ensureContains(
    packageJson,
    "step136:admin-console-campaign-type-ui-contracts-create-edit-filters-and-wording",
    "step136 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step136-admin-console-campaign-type-ui-contracts-create-edit-filters-and-wording",
    "verify:step136 script wiring"
  );

  console.log("verify-step-136-admin-console-campaign-type-ui-contracts-create-edit-filters-and-wording:ok", {
    verified: [
      campaignsApi,
      campaignCreateScreen,
      campaignDetailScreen,
      campaignsListScreen,
      authTypes,
      authClaims,
      packageJson
    ]
  });
}

main();

