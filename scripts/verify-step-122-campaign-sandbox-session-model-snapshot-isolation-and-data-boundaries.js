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
  const moduleFile = "services/api/src/modules/campaign-sandbox/campaign-sandbox.module.ts";
  const controller = "services/api/src/modules/campaign-sandbox/campaign-sandbox.controller.ts";
  const service = "services/api/src/modules/campaign-sandbox/campaign-sandbox.service.ts";
  const dto = "services/api/src/modules/campaign-sandbox/dto/create-campaign-sandbox-session.dto.ts";
  const appModule = "services/api/src/app.module.ts";
  const packageJson = "package.json";

  [schema, moduleFile, controller, service, dto, appModule, packageJson].forEach(ensureExists);

  ensureContains(schema, "enum CampaignSandboxSessionStatus", "sandbox session status enum");
  ensureContains(schema, "enum CampaignSandboxMode", "sandbox mode enum");
  ensureContains(schema, "enum CampaignSandboxLeadSourceMode", "sandbox lead source mode enum");
  ensureContains(schema, "enum CampaignSandboxDispatchMode", "sandbox dispatch mode enum");
  ensureContains(schema, "NO_DISPATCH", "no-dispatch enforcement enum value");
  ensureContains(schema, "model CampaignSandboxSession", "sandbox session model");
  ensureContains(schema, "campaignSnapshotHash", "snapshot hash field");
  ensureContains(schema, "campaignSnapshotJson", "snapshot payload field");
  ensureContains(schema, "model CampaignSandboxSessionLead", "sandbox session lead model");
  ensureContains(schema, "model CampaignSandboxArtifact", "sandbox artifact model");
  ensureContains(schema, "model CampaignSandboxEvent", "sandbox event model");
  ensureContains(schema, "model CampaignSandboxReview", "sandbox review model");
  ensureContains(schema, "model CampaignSandboxQueueState", "required sandbox queue state model");

  ensureContains(service, "createHash(\"sha256\")", "snapshot hash generation");
  ensureContains(service, "campaignSnapshotHash", "snapshot hash persistence");
  ensureContains(service, "campaignSnapshotJson", "snapshot payload persistence");
  ensureContains(service, "dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH", "no-dispatch enforced in session creation");
  ensureContains(service, "sandboxWritesOnly", "data-boundary snapshot marker");
  ensureContains(service, "excludesLiveRuntimeTables", "live/sandbox table separation marker");
  ensureContains(service, "campaignSandboxQueueState", "sandbox queue state persistence");

  ensureContains(controller, "@Controller(\"campaign-sandbox-sessions\")", "sandbox controller route");
  ensureContains(controller, "createSession", "sandbox create endpoint");
  ensureContains(controller, "listSessions", "sandbox list endpoint");
  ensureContains(controller, "getSession", "sandbox get endpoint");

  ensureContains(dto, "campaignId", "sandbox DTO campaignId");
  ensureContains(dto, "mode", "sandbox DTO mode");
  ensureContains(dto, "leadSourceMode", "sandbox DTO lead source mode");

  ensureContains(appModule, "CampaignSandboxModule", "sandbox module registration");

  ensureContains(
    packageJson,
    "step122:sandbox-session-model-snapshot-isolation-and-data-boundaries",
    "sandbox step122 compatibility-safe script"
  );
  ensureContains(
    packageJson,
    "verify:step122-sandbox-session-model-snapshot-isolation-and-data-boundaries",
    "sandbox verify:step122 compatibility-safe script"
  );

  console.log("verify-step-122-campaign-sandbox-session-model-snapshot-isolation-and-data-boundaries:ok", {
    verified: [schema, moduleFile, controller, service, dto, appModule, packageJson]
  });
}

main();
