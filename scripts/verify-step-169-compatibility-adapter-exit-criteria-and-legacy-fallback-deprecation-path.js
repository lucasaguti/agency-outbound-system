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
  const taxonomyFile = "services/api/src/modules/campaigns/launch-check-taxonomy.ts";
  const campaignsServiceFile = "services/api/src/modules/campaigns/campaigns.service.ts";
  const launchWorkspaceFile = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const campaignDetailFile = "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx";
  const campaignsApiFile = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const rolloutDoc = "docs/operations/campaign-launch-workspace-rollout-and-governance.md";
  const packageJson = "package.json";

  [taxonomyFile, campaignsServiceFile, launchWorkspaceFile, campaignDetailFile, campaignsApiFile, rolloutDoc, packageJson].forEach(
    ensureExists
  );

  // API/taxonomy contract: exit criteria + deprecation path markers.
  ensureContains(taxonomyFile, "adapterExitCriteria", "adapter exit criteria model");
  ensureContains(taxonomyFile, "deprecationWindow", "deprecation window model");
  ensureContains(taxonomyFile, "preferredInterpretationPath", "preferred interpretation path marker");
  ensureContains(taxonomyFile, "compatibilityViewsFallbackOnly: true", "fallback-only compatibility marker");

  // API launch checks expose bridge/deprecation/exit-criteria payload.
  ensureContains(campaignsServiceFile, "dualOutputBridgeContract:", "launch checks dual-output bridge output");
  ensureContains(
    campaignsServiceFile,
    "adapterExitCriteria: LAUNCH_CHECK_DUAL_OUTPUT_BRIDGE_CONTRACT.adapterExitCriteria",
    "launch checks adapter exit criteria output"
  );
  ensureContains(
    campaignsServiceFile,
    "deprecationWindow: LAUNCH_CHECK_DUAL_OUTPUT_BRIDGE_CONTRACT.deprecationWindow",
    "launch checks deprecation window output"
  );

  // UI compatibility adapters remain fallback-only and explicitly transitional.
  ensureContains(launchWorkspaceFile, "const compatibilityFallbackActive =", "workspace compatibility fallback activation marker");
  ensureContains(
    launchWorkspaceFile,
    "Transitional fallback-only view. Exit criteria to retire this compatibility path",
    "workspace fallback-only transitional guidance"
  );
  ensureContains(campaignDetailFile, "const compatibilityFallbackActive =", "campaign detail compatibility fallback activation marker");
  ensureContains(
    campaignDetailFile,
    "Transitional fallback-only view. Grouped required/optional taxonomy is the preferred interpretation path",
    "campaign detail fallback-only transitional guidance"
  );

  // Typed client contract includes bridge model.
  ensureContains(campaignsApiFile, "export type CampaignLaunchDualOutputBridgeContract =", "typed dual-output bridge contract");
  ensureContains(campaignsApiFile, "dualOutputBridgeContract?: CampaignLaunchDualOutputBridgeContract;", "typed launch-check bridge field");

  // Operational guidance documents controlled deprecation + exit criteria.
  ensureContains(
    rolloutDoc,
    "Group 7 compatibility-adapter exit criteria and legacy fallback deprecation path (Steps 168-169)",
    "group7 rollout section"
  );
  ensureContains(rolloutDoc, "Compatibility adapters remain in place until all exit criteria are continuously satisfied", "exit criteria guidance");
  ensureContains(rolloutDoc, "Compatibility views are fallback-only and must not become the primary readiness UX.", "fallback-only governance guidance");

  // Script wiring.
  ensureContains(
    packageJson,
    "step169:compatibility-adapter-exit-criteria-and-legacy-fallback-deprecation-path",
    "step169 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step169-compatibility-adapter-exit-criteria-and-legacy-fallback-deprecation-path",
    "verify:step169 script wiring"
  );

  console.log("verify-step-169-compatibility-adapter-exit-criteria-and-legacy-fallback-deprecation-path:ok", {
    verified: [taxonomyFile, campaignsServiceFile, launchWorkspaceFile, campaignDetailFile, campaignsApiFile, rolloutDoc, packageJson]
  });
}

main();

