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
  const createFile = "apps/web-console/src/features/admin/campaigns/campaign-create-screen.tsx";
  const detailFile = "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx";
  const packageJson = "package.json";

  [createFile, detailFile, packageJson].forEach(ensureExists);

  // Business create UX simplification and optional advanced path.
  ensureContains(createFile, "Using defaults", "business defaults summary card");
  ensureContains(createFile, "Inspect / Override strategy components (advanced)", "business advanced override accordion");
  ensureContains(createFile, "autoBindDefaults: campaignType === \"BUSINESS\"", "business autobind create payload");
  ensureContains(createFile, "advancedOverrides", "business advanced override payload support on create");

  // Agency explicit assembly prominence preserved.
  ensureContains(createFile, "{campaignType === \"AGENCY\" ? (", "agency explicit assembly branch");
  ensureContains(createFile, "Client profile", "agency explicit dependency controls");

  // Business detail defaults/provenance inspection + advanced override support.
  ensureContains(detailFile, "Strategy component resolution", "detail defaults/provenance section");
  ensureContains(detailFile, "Resolution status:", "provenance badge/message");
  ensureContains(detailFile, "Inspect resolved defaults and provenance", "resolved defaults inspection affordance");
  ensureContains(detailFile, "Enable advanced overrides", "detail advanced override toggle");
  ensureContains(detailFile, "autoBindDefaults: campaignType === \"BUSINESS\"", "business autobind update payload");
  ensureContains(detailFile, "advancedOverrides", "business advanced override payload support on update");
  ensureContains(detailFile, "Agency explicit assembly", "agency explicit detail messaging");

  // Script wiring.
  ensureContains(
    packageJson,
    "step147:business-campaign-create-and-detail-ux-for-defaults-inspection-and-advanced-overrides",
    "step147 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step147-business-campaign-create-and-detail-ux-for-defaults-inspection-and-advanced-overrides",
    "verify:step147 script wiring"
  );

  console.log("verify-step-147-business-campaign-create-and-detail-ux-for-defaults-inspection-and-advanced-overrides:ok", {
    verified: [createFile, detailFile, packageJson]
  });
}

main();

