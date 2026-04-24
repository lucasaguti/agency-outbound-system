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
  const apiClient = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const campaignDetail = "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx";
  const launchWorkspace = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const packageJson = "package.json";

  [apiClient, campaignDetail, launchWorkspace, packageJson].forEach(ensureExists);

  // API client grouped/tiered readiness contract.
  ensureContains(apiClient, "export type CampaignLaunchCheckEvaluation =", "launch-check evaluation type");
  ensureContains(apiClient, "export type CampaignLaunchCheckGroup =", "launch-check group type");
  ensureContains(apiClient, "export type CampaignLaunchChecksRecord =", "launch-check record type");
  ensureContains(apiClient, "requiredGroups?: CampaignLaunchCheckGroup[];", "required groups contract field");
  ensureContains(apiClient, "optionalGroups?: CampaignLaunchCheckGroup[];", "optional groups contract field");
  ensureContains(apiClient, "return request<CampaignLaunchChecksRecord>", "runLaunchChecks typed response");

  // Campaign detail grouped required/optional primary rendering + compatibility fallback.
  ensureContains(campaignDetail, "const sortedRequiredGroups = [...requiredGroupsPrimary].sort(", "required grouped sorting");
  ensureContains(campaignDetail, "const sortedOptionalGroups = [...optionalGroupsPrimary].sort(", "optional grouped sorting");
  ensureContains(campaignDetail, "Promoted requirements failing:", "promoted requirement visibility");
  ensureContains(campaignDetail, "Required readiness", "required readiness section");
  ensureContains(campaignDetail, "Optional readiness", "optional readiness section");
  ensureContains(campaignDetail, "Legacy flat checks (compatibility view)", "legacy fallback section");

  // Launch workspace grouped required/optional primary rendering + compatibility fallback.
  ensureContains(launchWorkspace, "const sortedRequiredGroups = [...requiredGroupsPrimary].sort(", "workspace required grouped sorting");
  ensureContains(launchWorkspace, "const sortedOptionalGroups = [...optionalGroupsPrimary].sort(", "workspace optional grouped sorting");
  ensureContains(launchWorkspace, "Policy-promoted optional checks are failing:", "workspace promoted requirement visibility");
  ensureContains(launchWorkspace, "Required readiness groups", "workspace required section");
  ensureContains(launchWorkspace, "Optional readiness groups", "workspace optional section");
  ensureContains(launchWorkspace, "Legacy flat checks (compatibility view)", "workspace legacy fallback section");

  // Script wiring.
  ensureContains(
    packageJson,
    "step142:api-client-and-admin-ui-migration-to-required-optional-grouped-readiness",
    "step142 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step142-api-client-and-admin-ui-migration-to-required-optional-grouped-readiness",
    "verify:step142 script wiring"
  );

  console.log("verify-step-142-api-client-and-admin-ui-migration-to-required-optional-grouped-readiness:ok", {
    verified: [apiClient, campaignDetail, launchWorkspace, packageJson]
  });
}

main();

