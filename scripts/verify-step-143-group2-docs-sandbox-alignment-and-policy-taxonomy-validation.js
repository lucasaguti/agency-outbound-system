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
  const policyFile = "services/api/src/modules/campaigns/campaign-launch-policy.ts";
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const launchWorkspaceUi = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const campaignDetailUi = "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx";

  const checklistDoc = "docs/operations/campaign-launch-checklist.md";
  const launchGovernanceDoc = "docs/operations/campaign-launch-workspace-rollout-and-governance.md";
  const sandboxGovernanceDoc =
    "docs/operations/sandbox-rollout-validation-governance-and-launch-workspace-integration.md";

  const step138Verifier = "scripts/verify-step-138-launch-check-taxonomy-model-and-group-metadata-foundation.js";
  const step139Verifier =
    "scripts/verify-step-139-campaign-policy-contract-resolver-and-optional-to-required-promotion-rules.js";
  const step140Verifier =
    "scripts/verify-step-140-run-launch-checks-grouped-envelope-compatibility-and-required-optional-evaluation.js";
  const step141Verifier =
    "scripts/verify-step-141-lifecycle-gate-enforcement-for-required-groups-and-promoted-optional-checks.js";
  const step142Verifier =
    "scripts/verify-step-142-api-client-and-admin-ui-migration-to-required-optional-grouped-readiness.js";

  const packageJson = "package.json";

  [
    taxonomyFile,
    policyFile,
    campaignsService,
    launchWorkspaceUi,
    campaignDetailUi,
    checklistDoc,
    launchGovernanceDoc,
    sandboxGovernanceDoc,
    step138Verifier,
    step139Verifier,
    step140Verifier,
    step141Verifier,
    step142Verifier,
    packageJson
  ].forEach(ensureExists);

  // Step 138 taxonomy baseline.
  ensureContains(taxonomyFile, 'export type LaunchCheckTier = "REQUIRED" | "OPTIONAL";', "tier taxonomy model");
  ensureContains(taxonomyFile, "export type LaunchCheckCategory =", "category taxonomy model");
  ensureContains(taxonomyFile, "buildLaunchCheckTaxonomyEnvelope", "taxonomy envelope builder");

  // Step 139 policy baseline.
  ensureContains(policyFile, "GOVERNED_AGENCY_CLIENT_LAUNCH", "governed policy contract");
  ensureContains(policyFile, "promotedOptionalCheckKeys", "promotion model keys");
  ensureContains(policyFile, "applyCampaignLaunchPolicyToChecks", "policy application utility");

  // Step 140 and 141 service baseline.
  ensureContains(campaignsService, "requiredGroups", "grouped required output");
  ensureContains(campaignsService, "optionalGroups", "grouped optional output");
  ensureContains(campaignsService, "optionalSummary", "optional summary output");
  ensureContains(campaignsService, "evaluateLifecycleGateBlocking", "lifecycle gate evaluator");
  ensureContains(campaignsService, "failedPromotedChecks", "promoted optional lifecycle payload");

  // Step 142 UI baseline.
  ensureContains(campaignDetailUi, "Legacy flat checks (compatibility view)", "campaign detail compatibility fallback");
  ensureContains(campaignDetailUi, "promoted from optional", "campaign detail promoted optional badge");
  ensureContains(launchWorkspaceUi, "Legacy flat checks (compatibility view)", "launch workspace compatibility fallback");
  ensureContains(launchWorkspaceUi, "Policy-promoted optional checks are failing:", "launch workspace promoted optional warning");

  // Step 143 docs alignment.
  ensureContains(checklistDoc, "Required categories are reviewed:", "checklist required category guidance");
  ensureContains(checklistDoc, "Optional categories are reviewed:", "checklist optional category guidance");
  ensureContains(checklistDoc, "promoted optional", "checklist promotion guidance");

  ensureContains(launchGovernanceDoc, "Required vs optional grouped readiness model", "launch governance grouped readiness section");
  ensureContains(launchGovernanceDoc, "promoted-to-required", "launch governance promoted optional wording");
  ensureContains(launchGovernanceDoc, "Compatibility notes during migration window", "launch governance compatibility section");

  ensureContains(sandboxGovernanceDoc, "Required vs optional grouped readiness interpretation", "sandbox grouped readiness section");
  ensureContains(sandboxGovernanceDoc, "Dual-output compatibility during migration", "sandbox dual-output section");
  ensureContains(sandboxGovernanceDoc, "required groups", "sandbox required group terminology");
  ensureContains(sandboxGovernanceDoc, "optional groups", "sandbox optional group terminology");

  // Script wiring.
  ensureContains(
    packageJson,
    "step143:group2-docs-sandbox-alignment-and-policy-taxonomy-validation",
    "step143 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step143-group2-docs-sandbox-alignment-and-policy-taxonomy-validation",
    "verify:step143 script wiring"
  );

  console.log("verify-step-143-group2-docs-sandbox-alignment-and-policy-taxonomy-validation:ok", {
    verified: [
      taxonomyFile,
      policyFile,
      campaignsService,
      campaignDetailUi,
      launchWorkspaceUi,
      checklistDoc,
      launchGovernanceDoc,
      sandboxGovernanceDoc,
      packageJson
    ]
  });
}

main();

