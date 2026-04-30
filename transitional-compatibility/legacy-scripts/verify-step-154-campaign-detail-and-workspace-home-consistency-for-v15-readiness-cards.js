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
  const campaignDetailFile = "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx";
  const workspaceHomeFile = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-home-screen.tsx";
  const packageJson = "package.json";

  [campaignDetailFile, workspaceHomeFile, packageJson].forEach(ensureExists);

  ensureContains(campaignDetailFile, "const fixedRequiredCardModel", "fixed required card model on campaign detail");
  ensureContains(campaignDetailFile, "Launch readiness cards (v1.5)", "v1.5 launch readiness heading on detail");
  ensureContains(campaignDetailFile, "Required readiness cards", "required cards section title on detail");
  ensureContains(campaignDetailFile, "Optional readiness groups", "optional groups section title on detail");
  ensureContains(campaignDetailFile, "<strong>Reason:</strong>", "reason terminology on detail cards");
  ensureContains(campaignDetailFile, "<strong>Next action:</strong>", "next action terminology on detail cards");
  ensureContains(campaignDetailFile, "PROMOTED REQUIRED", "promoted required clarity on detail evidence");

  ensureContains(workspaceHomeFile, "How this workspace works (v1.5 readiness model)", "v1.5 workspace-home guidance heading");
  ensureContains(workspaceHomeFile, "Required readiness is represented by four fixed cards", "fixed required cards explanation on workspace home");
  ensureContains(workspaceHomeFile, "Campaign-type guidance", "campaign-type guidance section");
  ensureContains(workspaceHomeFile, "minimal-input create path is intentional", "business minimal-input guidance on workspace home");
  ensureContains(workspaceHomeFile, "optional governance should stay highly visible", "agency optional governance guidance on workspace home");

  ensureContains(packageJson, "step154:campaign-detail-and-workspace-home-consistency-for-v15-readiness-cards", "step154 script wiring");
  ensureContains(
    packageJson,
    "verify:step154-campaign-detail-and-workspace-home-consistency-for-v15-readiness-cards",
    "verify:step154 script wiring"
  );

  console.log("verify-step-154-campaign-detail-and-workspace-home-consistency-for-v15-readiness-cards:ok", {
    verified: [campaignDetailFile, workspaceHomeFile, packageJson]
  });
}

main();

