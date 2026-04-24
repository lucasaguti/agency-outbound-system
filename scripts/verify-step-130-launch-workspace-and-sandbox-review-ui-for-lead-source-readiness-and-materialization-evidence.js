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
  const campaignsController = "services/api/src/modules/campaigns/campaigns.controller.ts";
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const campaignsApi = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const sandboxApi = "apps/web-console/src/features/admin/sandbox/api/campaign-sandbox-api.ts";
  const launchWorkspace = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const sandboxReview = "apps/web-console/src/features/admin/sandbox/sandbox-session-review-screen.tsx";
  const packageJson = "package.json";

  [campaignsController, campaignsService, campaignsApi, sandboxApi, launchWorkspace, sandboxReview, packageJson].forEach(ensureExists);

  ensureContains(campaignsController, '":campaignId/materialize-leads"', "campaign materialize endpoint");
  ensureContains(campaignsController, '":campaignId/materialization-summary"', "campaign materialization summary endpoint");
  ensureContains(campaignsService, "async materializeLeadsNow", "materialize leads service method");
  ensureContains(campaignsService, "async getMaterializationSummary", "materialization summary service method");

  ensureContains(campaignsApi, "materializeLeadsNow(campaignId: string)", "campaign API materialize method");
  ensureContains(campaignsApi, "getMaterializationSummary(campaignId: string)", "campaign API summary method");
  ensureContains(sandboxApi, "getMaterializationSummary(sessionId: string)", "sandbox API summary helper");
  ensureContains(sandboxApi, "materializeSessionLeads(sessionId: string)", "sandbox API materialize helper");

  ensureContains(launchWorkspace, "Lead source readiness", "launch workspace readiness section");
  ensureContains(launchWorkspace, "Materialize leads now", "launch workspace materialize action");
  ensureContains(launchWorkspace, "Sandbox can proceed with advisory outcomes where safe; live launch remains policy-gated via lifecycle authority.", "policy distinction messaging");

  ensureContains(sandboxReview, "Lead set origin and materialization evidence", "sandbox evidence panel");
  ensureContains(sandboxReview, "sandbox.runtime.lead-materialization-summary", "sandbox summary artifact usage");
  ensureContains(sandboxReview, "sandbox.runtime.lead-materialization-trace", "sandbox trace artifact usage");

  ensureContains(
    packageJson,
    "step130:launch-workspace-and-sandbox-review-ui-for-lead-source-readiness-and-materialization-evidence",
    "step130 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step130-launch-workspace-and-sandbox-review-ui-for-lead-source-readiness-and-materialization-evidence",
    "verify:step130 script wiring"
  );

  console.log("verify-step-130-launch-workspace-and-sandbox-review-ui-for-lead-source-readiness-and-materialization-evidence:ok", {
    verified: [campaignsController, campaignsService, campaignsApi, sandboxApi, launchWorkspace, sandboxReview, packageJson]
  });
}

main();

