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
  const campaignsController = "services/api/src/modules/campaigns/campaigns.controller.ts";
  const campaignsApiClient = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const packageJson = "package.json";

  [createDto, updateDto, campaignsService, campaignsController, campaignsApiClient, packageJson].forEach(ensureExists);

  // DTO contract relaxation + advanced overrides.
  ensureContains(createDto, "playbookVersionId?: string;", "create DTO optional playbookVersionId");
  ensureContains(createDto, "offerProfileId?: string;", "create DTO optional offerProfileId");
  ensureContains(createDto, "sequencePresetId?: string;", "create DTO optional sequencePresetId");
  ensureContains(createDto, "autoBindDefaults?: boolean;", "create DTO autoBindDefaults field");
  ensureContains(createDto, "advancedOverrides?: {", "create DTO advancedOverrides field");

  ensureContains(updateDto, "autoBindDefaults?: boolean;", "update DTO autoBindDefaults field");
  ensureContains(updateDto, "advancedOverrides?: {", "update DTO advancedOverrides field");

  // Service semantics consume advanced override request shape.
  ensureContains(campaignsService, "const advancedOverrides = dto.advancedOverrides ?? {};", "service advanced override extraction");
  ensureContains(campaignsService, "requestedPlaybookVersionId", "service requested playbook override variable");
  ensureContains(campaignsService, "requestedOfferProfileId", "service requested offer override variable");
  ensureContains(campaignsService, "requestedSequencePresetId", "service requested sequence override variable");
  ensureContains(campaignsService, "requestedTemplateSet", "service requested template override variable");
  ensureContains(campaignsService, "requestedPrimaryTemplateIds", "service requested primary templates override variable");

  // Agency explicit behavior stays encoded via resolver path.
  ensureContains(campaignsService, "resolveCampaignAssembly", "resolver-based assembly integration");

  // Controller contract remains wired to DTO boundary.
  ensureContains(campaignsController, "createCampaign(@Body() dto: CreateCampaignDto", "controller create DTO wiring");
  ensureContains(campaignsController, "@Body() dto: UpdateCampaignDto", "controller update DTO wiring");

  // API client contract updates.
  ensureContains(campaignsApiClient, "export type CampaignAdvancedOverridesInput = {", "api client advanced override type");
  ensureContains(campaignsApiClient, "autoBindDefaults?: boolean;", "api client autoBindDefaults support");
  ensureContains(campaignsApiClient, "advancedOverrides?: CampaignAdvancedOverridesInput;", "api client advancedOverrides support");
  ensureContains(campaignsApiClient, "playbookVersionId?: string;", "api client optional playbookVersionId");
  ensureContains(campaignsApiClient, "offerProfileId?: string;", "api client optional offerProfileId");
  ensureContains(campaignsApiClient, "sequencePresetId?: string;", "api client optional sequencePresetId");

  // Script wiring.
  ensureContains(
    packageJson,
    "step145:business-campaign-create-update-dto-and-api-contracts-for-autobind-and-advanced-overrides",
    "step145 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step145-business-campaign-create-update-dto-and-api-contracts-for-autobind-and-advanced-overrides",
    "verify:step145 script wiring"
  );

  console.log("verify-step-145-business-campaign-create-update-dto-and-api-contracts-for-autobind-and-advanced-overrides:ok", {
    verified: [createDto, updateDto, campaignsService, campaignsController, campaignsApiClient, packageJson]
  });
}

main();

