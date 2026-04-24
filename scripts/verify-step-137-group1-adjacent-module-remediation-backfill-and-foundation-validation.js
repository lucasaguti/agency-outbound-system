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
  const schema = "packages/db/prisma/schema.prisma";
  const policy = "services/api/src/modules/campaigns/campaign-tenancy-policy.ts";
  const authTypes = "services/api/src/modules/auth/auth.types.ts";
  const requestContext = "services/api/src/common/types/request-context.ts";
  const createDto = "services/api/src/modules/campaigns/dto/create-campaign.dto.ts";
  const updateDto = "services/api/src/modules/campaigns/dto/update-campaign.dto.ts";

  const economics = "services/api/src/modules/campaign-economics/campaign-economics.service.ts";
  const sandbox = "services/api/src/modules/campaign-sandbox/campaign-sandbox.service.ts";
  const dedupe = "services/api/src/modules/dedupe/dedupe.service.ts";
  const candidateHandoff = "services/api/src/modules/ingestion/candidate-outbound-handoff.service.ts";
  const leadMaterialization = "services/api/src/modules/lead-materialization/lead-materialization.service.ts";
  const leadPool = "services/api/src/modules/lead-pool/lead-pool.service.ts";
  const composition = "services/api/src/modules/outbound-composition/outbound-composition.service.ts";
  const compositionResolver = "services/api/src/modules/outbound-composition/composition-context-resolver.service.ts";
  const reports = "services/api/src/modules/reports/reports.service.ts";
  const suppressions = "services/api/src/modules/suppressions/suppressions.service.ts";

  const rolloutDoc = "docs/operations/group1-adjacent-module-remediation-backfill-and-foundation-validation.md";
  const packageJson = "package.json";

  [
    schema,
    policy,
    authTypes,
    requestContext,
    createDto,
    updateDto,
    economics,
    sandbox,
    dedupe,
    candidateHandoff,
    leadMaterialization,
    leadPool,
    composition,
    compositionResolver,
    reports,
    suppressions,
    rolloutDoc,
    packageJson
  ].forEach(ensureExists);

  // Step 132–136 foundation markers.
  ensureContains(schema, "enum TenantAccountType", "step132 tenant account type groundwork");
  ensureContains(schema, "enum CampaignType", "step132 campaign type groundwork");
  ensureContains(policy, "assertAllowedCampaignOwnership", "step133 policy validator");
  ensureContains(authTypes, "ownershipAccountType", "step134 auth ownership claim");
  ensureContains(requestContext, "campaignScopeType", "step134 request context campaign scope");
  ensureContains(createDto, "campaignType!: CampaignType", "step135 create campaign campaignType required");
  ensureContains(updateDto, "clientId?: string | null", "step135 update campaign nullable client scope");

  // Step 137 adjacent-module remediation markers.
  ensureContains(economics, "private assertClientReadable(clientId: string | null", "economics nullable client readability");
  ensureContains(sandbox, "private assertClientReadable(clientId: string | null", "sandbox nullable client readability");
  ensureContains(sandbox, "...(session.campaign.clientId ? { clientId: session.campaign.clientId } : {})", "sandbox nullable client filters");
  ensureContains(dedupe, "...(campaign.clientId ? { clientId: campaign.clientId } : {})", "dedupe nullable client filters");
  ensureContains(candidateHandoff, "clientId: campaign.clientId ?? contact.clientId", "ingestion handoff client fallback");
  ensureContains(leadMaterialization, "...(campaign.clientId ? { clientId: campaign.clientId } : {})", "lead materialization nullable client filters");
  ensureContains(leadPool, "...(campaign.clientId ? { clientId: campaign.clientId } : {})", "lead pool nullable client filters");
  ensureContains(composition, "private assertClientReadable(clientId: string | null", "composition nullable client readability");
  ensureContains(
    compositionResolver,
    "...(enrollment.campaign.clientId ? { clientId: enrollment.campaign.clientId } : {})",
    "composition context nullable client filters"
  );
  ensureContains(reports, "private assertClientReadable(clientId: string | null", "reports nullable client readability");
  ensureContains(suppressions, "clientId = clientId ?? campaign.clientId ?? undefined", "suppressions nullable campaign client fallback");

  // Backfill/rollout documentation markers.
  ensureContains(rolloutDoc, "default to `campaignType=AGENCY`", "legacy backfill default classification");
  ensureContains(rolloutDoc, "manual review", "manual review path documentation");
  ensureContains(rolloutDoc, "stricter DB constraints", "rollout sequencing documentation");
  ensureContains(rolloutDoc, "Compatibility notes", "legacy filter/report compatibility notes");

  // Script wiring.
  ensureContains(
    packageJson,
    "step137:group1-adjacent-module-remediation-backfill-and-foundation-validation",
    "step137 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step137-group1-adjacent-module-remediation-backfill-and-foundation-validation",
    "verify:step137 script wiring"
  );

  console.log("verify-step-137-group1-adjacent-module-remediation-backfill-and-foundation-validation:ok", {
    verified: [
      schema,
      policy,
      authTypes,
      requestContext,
      createDto,
      updateDto,
      economics,
      sandbox,
      dedupe,
      candidateHandoff,
      leadMaterialization,
      leadPool,
      composition,
      compositionResolver,
      reports,
      suppressions,
      rolloutDoc,
      packageJson
    ]
  });
}

main();

