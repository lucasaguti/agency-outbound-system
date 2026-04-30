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
  const homeScreen = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-home-screen.tsx";
  const workspaceScreen = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const homeRoute = "apps/web-console/src/app/(protected)/admin/campaigns/launch/page.tsx";
  const campaignRoute = "apps/web-console/src/app/(protected)/admin/campaigns/[campaignId]/launch/page.tsx";
  const campaignsList = "apps/web-console/src/features/admin/campaigns/campaigns-list-screen.tsx";
  const campaignDetail = "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx";
  const packageJson = "package.json";

  [homeScreen, workspaceScreen, homeRoute, campaignRoute, campaignsList, campaignDetail, packageJson].forEach(ensureExists);

  ensureContains(homeScreen, "How this workspace works", "workspace home explainer card");
  ensureContains(homeScreen, "Strategy", "stage explainer contains Strategy");
  ensureContains(homeScreen, "Sequence & Copy", "stage explainer contains Sequence & Copy");
  ensureContains(homeScreen, "Campaign Assembly", "stage explainer contains Campaign Assembly");
  ensureContains(homeScreen, "Readiness & Launch", "stage explainer contains Readiness & Launch");
  ensureContains(homeScreen, "Pinned blockers and next actions", "home blockers and next-actions summary");

  ensureContains(workspaceScreen, "Stage model", "campaign workspace stage shell");
  ensureContains(workspaceScreen, "Pinned blockers and next actions", "campaign workspace blockers area");
  ensureContains(workspaceScreen, "Run launch checks", "campaign workspace launch check action");
  ensureContains(workspaceScreen, "Approve / activate from campaign detail", "campaign workspace lifecycle handoff link");

  ensureContains(homeRoute, "CampaignLaunchWorkspaceHomeScreen", "workspace home route wiring");
  ensureContains(campaignRoute, "CampaignLaunchWorkspaceScreen", "campaign workspace route wiring");
  ensureContains(homeRoute, "SurfaceGuard", "workspace home admin guard");
  ensureContains(campaignRoute, "SurfaceGuard", "campaign workspace admin guard");

  ensureContains(campaignsList, "/admin/campaigns/launch", "campaign list launch workspace entrypoint");
  ensureContains(campaignsList, "/launch", "campaign list per-campaign launch workspace link");
  ensureContains(campaignDetail, "/launch", "campaign detail launch workspace entrypoint");

  ensureContains(packageJson, "step113:campaign-launch-workspace-shell-stage-model-and-information-architecture", "step113 script wiring");
  ensureContains(
    packageJson,
    "verify:step113-campaign-launch-workspace-shell-stage-model-and-information-architecture",
    "verify step113 script wiring"
  );

  console.log("verify-step-113-campaign-launch-workspace-shell-stage-model-and-information-architecture:ok", {
    verified: [homeScreen, workspaceScreen, homeRoute, campaignRoute, campaignsList, campaignDetail, packageJson]
  });
}

main();

