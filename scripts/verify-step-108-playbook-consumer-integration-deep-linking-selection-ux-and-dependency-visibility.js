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
  const detail = "apps/web-console/src/features/admin/catalog/playbook-detail-screen.tsx";
  const templateForm = "apps/web-console/src/features/admin/templates/template-form.tsx";
  const presetForm = "apps/web-console/src/features/admin/sequence-presets/sequence-preset-form.tsx";
  const campaignCreate = "apps/web-console/src/features/admin/campaigns/campaign-create-screen.tsx";
  const offerCreate = "apps/web-console/src/features/admin/offers/offer-create-screen.tsx";

  [detail, templateForm, presetForm, campaignCreate, offerCreate, "package.json"].forEach(ensureExists);

  ensureContains(detail, "Templates:", "template dependency count row");
  ensureContains(detail, "Sequence presets:", "sequence preset dependency count row");
  ensureContains(detail, "Offers:", "offer dependency count row");
  ensureContains(detail, "Campaigns linked by playbook versions", "campaign dependency count row");
  ensureContains(detail, "active:", "active-campaign split count");
  ensureContains(detail, "Clients with industry playbook linkage", "client dependency count row");
  ensureContains(detail, "Create template for this playbook", "quick action create template deep-link");
  ensureContains(detail, "Create sequence preset for this playbook", "quick action create sequence preset deep-link");
  ensureContains(detail, "Create offer for this playbook", "quick action create offer deep-link");
  ensureContains(detail, "Create campaign from this playbook", "quick action create campaign deep-link");

  ensureContains(templateForm, "useSearchParams", "template form query-param seed support");
  ensureContains(templateForm, "Open playbook detail", "template playbook deep-link guidance");

  ensureContains(presetForm, "useSearchParams", "sequence preset form query-param seed support");
  ensureContains(presetForm, "Open playbook detail", "sequence preset playbook deep-link guidance");

  ensureContains(campaignCreate, "★ approved", "campaign approved-version emphasis");
  ensureContains(campaignCreate, "No approved version exists for this playbook", "campaign empty-state guidance");
  ensureContains(campaignCreate, "Open version management", "campaign deep-link to playbook version management");

  ensureContains(offerCreate, "Open playbook detail", "offer playbook deep-link guidance");
  ensureContains(offerCreate, "No playbooks found", "offer playbook empty-state guidance");

  ensureContains(
    "package.json",
    "step108:playbook-consumer-integration-deep-linking-selection-ux-and-dependency-visibility",
    "step108 script wiring"
  );
  ensureContains(
    "package.json",
    "verify:step108-playbook-consumer-integration-deep-linking-selection-ux-and-dependency-visibility",
    "verify step108 script wiring"
  );

  console.log("verify-step-108-playbook-consumer-integration-deep-linking-selection-ux-and-dependency-visibility:ok", {
    verified: [detail, templateForm, presetForm, campaignCreate, offerCreate, "package.json"]
  });
}

main();

