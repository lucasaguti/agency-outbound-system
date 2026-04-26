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
  const taxonomyFile = "services/api/src/modules/campaigns/launch-check-taxonomy.ts";
  const launchWorkspaceFile = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const sandboxReviewFile = "apps/web-console/src/features/admin/sandbox/sandbox-session-review-screen.tsx";
  const packageJson = "package.json";

  [sandboxServiceFile, campaignsServiceFile, taxonomyFile, launchWorkspaceFile, sandboxReviewFile, packageJson].forEach(ensureExists);

  // No-dispatch + advisory sandbox regression guards.
  ensureContains(sandboxServiceFile, "type CampaignSandboxDispatchModeValue = \"NO_DISPATCH\"", "sandbox dispatch mode locked to NO_DISPATCH");
  ensureContains(sandboxServiceFile, "const SANDBOX_DISPATCH_MODE_NO_DISPATCH: CampaignSandboxDispatchModeValue = \"NO_DISPATCH\"", "sandbox NO_DISPATCH constant");
  ensureContains(sandboxServiceFile, "status: \"COMPLETED_NO_DISPATCH\"", "sandbox completed no-dispatch queue state");
  ensureContains(sandboxServiceFile, "advisoryOnly: true", "sandbox advisory flag preserved");
  ensureContains(sandboxServiceFile, "v15PolicyBoundary: \"sandbox_rehearsal_not_launch_authority\"", "sandbox v1.5 authority boundary marker");
  ensureContains(sandboxServiceFile, "mayNotApproveOrActivateCampaign: true", "sandbox cannot approve/activate marker");

  // Lifecycle authority boundary regression guards.
  ensureContains(campaignsServiceFile, "message: \"Campaign cannot reach APPROVED without passing launch checks\"", "approve lifecycle boundary message");
  ensureContains(campaignsServiceFile, "message: \"Campaign cannot be activated until launch checks pass\"", "activate lifecycle boundary message");
  ensureContains(campaignsServiceFile, "authorityBoundary:", "launch checks authority boundary block");
  ensureContains(campaignsServiceFile, "launchAuthority: \"live_campaign_lifecycle_only\"", "live lifecycle authority marker");
  ensureContains(campaignsServiceFile, "sandboxAuthority: \"advisory_only_no_dispatch\"", "sandbox advisory authority marker");
  ensureContains(campaignsServiceFile, "sandboxReplacesLiveLifecycle: false", "no sandbox lifecycle replacement marker");

  // lead_readiness + materialization required-group regression guards.
  ensureContains(taxonomyFile, "lead_materialization_complete", "materialization check key in taxonomy");
  ensureContains(taxonomyFile, "label: \"Lead materialization complete\"", "materialization taxonomy label");
  ensureContains(taxonomyFile, "category: \"lead_readiness\"", "materialization under lead_readiness category");

  // Campaign-type UX still presentational-only, not authority-changing.
  ensureContains(launchWorkspaceFile, "sandbox authority remains advisory/no-dispatch for both BUSINESS and AGENCY campaigns", "campaign-type UX keeps shared authority boundary");
  ensureContains(launchWorkspaceFile, "const sandboxCreateLabel = isBusinessCampaign", "campaign-type-aware create label branch");
  ensureContains(launchWorkspaceFile, "const sandboxStartLabel = isBusinessCampaign", "campaign-type-aware start label branch");

  // Sandbox review consistency + advisory marker.
  ensureContains(sandboxReviewFile, "Required readiness groups:", "sandbox required-group summary");
  ensureContains(sandboxReviewFile, "Optional readiness groups:", "sandbox optional-group summary");
  ensureContains(sandboxReviewFile, "remaining advisory-only and non-activating", "sandbox advisory-only non-activating wording");

  // Script wiring.
  ensureContains(
    packageJson,
    "step166:group6-regression-hardening-no-dispatch-and-lifecycle-boundary-validation",
    "step166 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step166-group6-regression-hardening-no-dispatch-and-lifecycle-boundary-validation",
    "verify:step166 script wiring"
  );

  console.log("verify-step-166-group6-regression-hardening-no-dispatch-and-lifecycle-boundary-validation:ok", {
    verified: [sandboxServiceFile, campaignsServiceFile, taxonomyFile, launchWorkspaceFile, sandboxReviewFile, packageJson]
  });
}

main();

