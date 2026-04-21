/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function ensureExists(file) {
  if (!fs.existsSync(path.resolve(process.cwd(), file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const text = fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
  if (!text.includes(needle)) {
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function main() {
  const workspace = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const workspaceHome = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-home-screen.tsx";
  const routeHome = "apps/web-console/src/app/(protected)/admin/campaigns/launch/page.tsx";
  const routeCampaign = "apps/web-console/src/app/(protected)/admin/campaigns/[campaignId]/launch/page.tsx";
  const checklistDoc = "docs/operations/campaign-launch-checklist.md";
  const governanceDoc = "docs/operations/campaign-launch-workspace-rollout-and-governance.md";
  const matrixDoc = "docs/operations/runtime-validation-matrix.md";
  const packageJson = "package.json";

  [workspace, workspaceHome, routeHome, routeCampaign, checklistDoc, governanceDoc, matrixDoc, packageJson].forEach(ensureExists);

  ensureContains(workspace, "Stage model", "Step 113 stage model shell");
  ensureContains(workspace, "Dependency bundles", "Step 114 dependency bundles section");
  ensureContains(workspace, "sessionStorage", "Step 114 state-preservation behavior");
  ensureContains(workspace, "Sequence & copy bundle", "Step 115 sequence/copy section");
  ensureContains(workspace, "Readiness state:", "Step 115 guided readiness metadata");
  ensureContains(workspace, "readiness-command-center", "Step 116 readiness command center id");
  ensureContains(workspace, "Readiness command center", "Step 116 command center heading");
  ensureContains(workspace, "Move to awaiting checks", "Step 116 lifecycle action");
  ensureContains(workspace, "Run launch checks", "Step 116 lifecycle action");
  ensureContains(workspace, "Approve campaign", "Step 116 lifecycle action");
  ensureContains(workspace, "Activate campaign", "Step 116 lifecycle action");

  ensureContains(workspaceHome, "Campaign launch workspace", "workspace home shell");
  ensureContains(routeHome, "CampaignLaunchWorkspaceHomeScreen", "workspace home route wiring");
  ensureContains(routeCampaign, "CampaignLaunchWorkspaceScreen", "workspace campaign route wiring");

  ensureContains(checklistDoc, "Step 117 workspace governance", "checklist pointer section");
  ensureContains(checklistDoc, "campaign-launch-workspace-rollout-and-governance.md", "checklist pointer link");

  ensureContains(governanceDoc, "does not use one giant master launch form", "workflow governance rationale");
  ensureContains(governanceDoc, "Readiness command center", "command center governance coverage");
  ensureContains(governanceDoc, "Recommended operator workflow", "operator workflow guidance section");

  ensureContains(matrixDoc, "RUNTIME117-CAMPAIGN-LAUNCH-001", "runtime matrix Step 117 row");

  ensureContains(
    packageJson,
    "step117:campaign-launch-workspace-rollout-verification-and-workflow-governance",
    "step117 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step117-campaign-launch-workspace-rollout-verification-and-workflow-governance",
    "verify step117 script wiring"
  );

  console.log("verify-step-117-campaign-launch-workspace-rollout-verification-and-workflow-governance:ok", {
    verified: [workspace, workspaceHome, routeHome, routeCampaign, checklistDoc, governanceDoc, matrixDoc, packageJson]
  });
}

main();

