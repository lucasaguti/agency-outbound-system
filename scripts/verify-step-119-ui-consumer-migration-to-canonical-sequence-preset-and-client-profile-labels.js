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

function ensureNotContains(file, needle, label) {
  const text = read(file);
  if (text.includes(needle)) {
    throw new Error(`Unexpected ${label} in ${file}`);
  }
}

function main() {
  const campaignCreate = "apps/web-console/src/features/admin/campaigns/campaign-create-screen.tsx";
  const playbooksCatalog = "apps/web-console/src/features/admin/catalog/playbooks-catalog-screen.tsx";
  const clientDetail = "apps/web-console/src/features/admin/clients/client-detail-screen.tsx";
  const clientOnboardingSummary = "apps/web-console/src/features/admin/clients/client-onboarding-summary-card.tsx";
  const launchWorkspace = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const packageJson = "package.json";

  [campaignCreate, playbooksCatalog, clientDetail, clientOnboardingSummary, launchWorkspace, packageJson].forEach(ensureExists);

  ensureContains(campaignCreate, "row.displayLabel", "canonical client profile label usage");
  ensureContains(campaignCreate, "row.name", "canonical sequence preset label usage");
  ensureContains(playbooksCatalog, "row.name", "canonical sequence preset list label usage");
  ensureContains(clientDetail, "activeProfile.displayLabel", "canonical client profile display usage");
  ensureContains(clientOnboardingSummary, "activeProfile.displayLabel", "canonical onboarding profile display usage");
  ensureContains(launchWorkspace, "sequencePreset?.name", "canonical launch workspace sequence preset usage");

  ensureNotContains(campaignCreate, "presetName", "legacy presetName read");
  ensureNotContains(playbooksCatalog, "presetName", "legacy presetName read");
  ensureNotContains(launchWorkspace, "presetName", "legacy presetName read");

  ensureNotContains(campaignCreate, "profileName", "legacy profileName read");
  ensureNotContains(clientDetail, "profileName", "legacy profileName read");
  ensureNotContains(clientOnboardingSummary, "profileName", "legacy profileName read");

  const benchmarkWarningFiles = [
    "apps/web-console/src/features/admin/catalog/playbook-version-form.tsx",
    "apps/web-console/src/features/admin/catalog/playbooks-catalog-screen.tsx"
  ];
  const benchmarkHits = benchmarkWarningFiles.filter((file) => fs.existsSync(path.resolve(process.cwd(), file)) && read(file).includes("profileName"));
  if (benchmarkHits.length > 0) {
    console.warn("verify-step-119 warning: benchmark profileName remains outside Step 119 scope", { files: benchmarkHits });
  }

  ensureContains(
    packageJson,
    "step119:ui-consumer-migration-to-canonical-sequence-preset-and-client-profile-labels",
    "step119 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step119-ui-consumer-migration-to-canonical-sequence-preset-and-client-profile-labels",
    "verify step119 script wiring"
  );

  console.log("verify-step-119-ui-consumer-migration-to-canonical-sequence-preset-and-client-profile-labels:ok", {
    verified: [campaignCreate, playbooksCatalog, clientDetail, clientOnboardingSummary, launchWorkspace, packageJson]
  });
}

main();

