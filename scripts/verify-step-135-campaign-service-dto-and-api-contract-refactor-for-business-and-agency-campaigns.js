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
  const createDto = "services/api/src/modules/campaigns/dto/create-campaign.dto.ts";
  const updateDto = "services/api/src/modules/campaigns/dto/update-campaign.dto.ts";
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const campaignsApi = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const campaignCreateScreen = "apps/web-console/src/features/admin/campaigns/campaign-create-screen.tsx";
  const packageJson = "package.json";

  [createDto, updateDto, campaignsService, campaignsApi, campaignCreateScreen, packageJson].forEach(ensureExists);

  // DTO contract: campaignType explicit, clientId conditional.
  ensureContains(createDto, "campaignType!: CampaignType", "create DTO required campaignType");
  ensureContains(createDto, "clientId?: string", "create DTO conditional clientId");
  ensureContains(updateDto, "campaignType?: CampaignType", "update DTO campaignType");
  ensureContains(updateDto, "clientId?: string | null", "update DTO nullable/conditional clientId");

  // Service invariants branch by campaign type and avoid unconditional client assumptions.
  ensureContains(campaignsService, "const nextClientId = dto.clientId !== undefined ? dto.clientId : existing.clientId;", "update flow clientId branch");
  ensureContains(campaignsService, "campaignType: CampaignType;", "dependency graph campaignType input");
  ensureContains(campaignsService, "if (input.campaignType === CampaignType.AGENCY)", "agency dependency branch");
  ensureContains(campaignsService, "if (input.campaignType === CampaignType.BUSINESS)", "business dependency branch");
  ensureContains(campaignsService, "campaign.clientId", "null-safe clientId-aware service logic");

  // API contract updates for web client surface.
  ensureContains(campaignsApi, "campaignType: \"BUSINESS\" | \"AGENCY\";", "campaign API create campaignType contract");
  ensureContains(campaignsApi, "clientId?: string;", "campaign API create optional clientId");
  ensureContains(campaignsApi, "clientId?: string | null;", "campaign API update nullable clientId");
  ensureContains(campaignCreateScreen, "const CAMPAIGN_TYPES = [\"BUSINESS\", \"AGENCY\"] as const;", "create screen campaign type options");
  ensureContains(campaignCreateScreen, "clientId: campaignType === \"AGENCY\" ? clientId : undefined", "create screen conditional client binding");

  // Script wiring.
  ensureContains(
    packageJson,
    "step135:campaign-service-dto-and-api-contract-refactor-for-business-and-agency-campaigns",
    "step135 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step135-campaign-service-dto-and-api-contract-refactor-for-business-and-agency-campaigns",
    "verify:step135 script wiring"
  );

  console.log("verify-step-135-campaign-service-dto-and-api-contract-refactor-for-business-and-agency-campaigns:ok", {
    verified: [createDto, updateDto, campaignsService, campaignsApi, campaignCreateScreen, packageJson]
  });
}

main();

