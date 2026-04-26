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
  const sandboxServiceFile = "services/api/src/modules/campaign-sandbox/campaign-sandbox.service.ts";
  const campaignsServiceFile = "services/api/src/modules/campaigns/campaigns.service.ts";
  const launchWorkspaceFile = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const sandboxReviewFile = "apps/web-console/src/features/admin/sandbox/sandbox-session-review-screen.tsx";
  const campaignDetailFile = "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx";
  const taxonomyFile = "services/api/src/modules/campaigns/launch-check-taxonomy.ts";
  const docsSandbox = "docs/operations/sandbox-rollout-validation-governance-and-launch-workspace-integration.md";
  const docsChecklist = "docs/operations/campaign-launch-checklist.md";
  const packageJson = "package.json";

  [
    sandboxServiceFile,
    campaignsServiceFile,
    launchWorkspaceFile,
    sandboxReviewFile,
    campaignDetailFile,
    taxonomyFile,
    docsSandbox,
    docsChecklist,
    packageJson
  ].forEach(ensureExists);

  // Step 162 sandbox authority normalization.
  ensureContains(sandboxServiceFile, "sandbox-authority-contract.v1.5", "sandbox authority contract version marker");
  ensureContains(sandboxServiceFile, "supportedCampaignTypes: [\"BUSINESS\", \"AGENCY\"]", "sandbox both-campaign-type support marker");
  ensureContains(sandboxServiceFile, "mayNotApproveOrActivateCampaign: true", "sandbox non-authority marker");

  // Step 163 campaign-type-aware presentational UX alignment.
  ensureContains(launchWorkspaceFile, "const sandboxCreateLabel = isBusinessCampaign", "campaign-type sandbox create label branching");
  ensureContains(launchWorkspaceFile, "const sandboxStartLabel = isBusinessCampaign", "campaign-type sandbox start label branching");
  ensureContains(launchWorkspaceFile, "advisory/no-dispatch for both BUSINESS and AGENCY campaigns", "campaign-type presentation but shared authority boundary copy");

  // Step 164 lead_readiness/materialization harmonization.
  ensureContains(campaignsServiceFile, "Lead readiness materialization complete with status", "api lead-readiness materialization complete wording");
  ensureContains(campaignsServiceFile, "Lead readiness blocked: materialization required but incomplete or blocked", "api lead-readiness blocked wording");
  ensureContains(launchWorkspaceFile, "Lead readiness materialization state:", "launch workspace lead-readiness materialization state wording");
  ensureContains(sandboxReviewFile, "lead_readiness materialization reason codes:", "sandbox review lead-readiness reason-code wording");

  // Step 165 adjacent-surface required/optional consistency.
  ensureContains(sandboxReviewFile, "Required readiness groups:", "sandbox required group summary");
  ensureContains(sandboxReviewFile, "Optional readiness groups:", "sandbox optional group summary");
  ensureContains(campaignDetailFile, "Required readiness cards", "campaign detail required readiness section");
  ensureContains(campaignDetailFile, "Optional readiness groups", "campaign detail optional readiness section");

  // Step 166 regression hardening boundary markers.
  ensureContains(sandboxServiceFile, "type CampaignSandboxDispatchModeValue = \"NO_DISPATCH\"", "sandbox no-dispatch type lock");
  ensureContains(sandboxServiceFile, "status: \"COMPLETED_NO_DISPATCH\"", "sandbox completed no-dispatch state");
  ensureContains(campaignsServiceFile, "launchAuthority: \"live_campaign_lifecycle_only\"", "live lifecycle authority marker");
  ensureContains(taxonomyFile, "lead_materialization_complete", "materialization taxonomy check key");
  ensureContains(taxonomyFile, "category: \"lead_readiness\"", "materialization under lead_readiness");

  // Group 6 docs/governance presence.
  ensureContains(
    docsSandbox,
    "Group 6 sandbox + materialization v1.5 alignment rollout and governance (Steps 162-167)",
    "group6 rollout section in sandbox governance doc"
  );
  ensureContains(docsSandbox, "campaign-type-aware sandbox UX differences are presentational guidance only", "group6 campaign-type presentational-only guidance");
  ensureContains(docsSandbox, "lead materialization remains inside required `lead_readiness` semantics", "group6 lead_readiness/materialization guidance");
  ensureContains(docsChecklist, "Group 6 sandbox/materialization alignment validation checks (Steps 162-167)", "group6 checklist section");

  // Script wiring coverage for Group 6 set.
  [
    "step162:sandbox-advisory-authority-and-v15-policy-contract-normalization",
    "step163:campaign-type-aware-sandbox-and-launch-workspace-behavior-alignment",
    "step164:lead-materialization-within-lead-readiness-group-and-reason-code-harmonization",
    "step165:sandbox-review-and-campaign-detail-consistency-with-required-optional-readiness-model",
    "step166:group6-regression-hardening-no-dispatch-and-lifecycle-boundary-validation",
    "step167:group6-sandbox-and-materialization-alignment-rollout-governance-and-validation",
    "verify:step162-sandbox-advisory-authority-and-v15-policy-contract-normalization",
    "verify:step163-campaign-type-aware-sandbox-and-launch-workspace-behavior-alignment",
    "verify:step164-lead-materialization-within-lead-readiness-group-and-reason-code-harmonization",
    "verify:step165-sandbox-review-and-campaign-detail-consistency-with-required-optional-readiness-model",
    "verify:step166-group6-regression-hardening-no-dispatch-and-lifecycle-boundary-validation",
    "verify:step167-group6-sandbox-and-materialization-alignment-rollout-governance-and-validation"
  ].forEach((needle) => ensureContains(packageJson, needle, `script wiring: ${needle}`));

  console.log("verify-step-167-group6-sandbox-and-materialization-alignment-rollout-governance-and-validation:ok", {
    verified: [
      sandboxServiceFile,
      campaignsServiceFile,
      launchWorkspaceFile,
      sandboxReviewFile,
      campaignDetailFile,
      taxonomyFile,
      docsSandbox,
      docsChecklist,
      packageJson
    ]
  });
}

main();

