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
  const wizardScreen = "apps/web-console/src/features/admin/sending-identities/sending-identity-setup-wizard-screen.tsx";
  const detailScreen = "apps/web-console/src/features/admin/sending-identities/sending-identity-detail-screen.tsx";
  const listScreen = "apps/web-console/src/features/admin/sending-identities/sending-identities-screen.tsx";
  const createScreen = "apps/web-console/src/features/admin/sending-identities/sending-identity-create-screen.tsx";
  const apiClient = "apps/web-console/src/features/admin/sending-identities/api/create-sending-identities-api.ts";
  const setupRoute = "apps/web-console/src/app/(protected)/admin/sending-identities/[identityId]/setup/page.tsx";
  const detailRoute = "apps/web-console/src/app/(protected)/admin/sending-identities/[identityId]/page.tsx";

  [
    wizardScreen,
    detailScreen,
    listScreen,
    createScreen,
    apiClient,
    setupRoute,
    detailRoute,
    "package.json"
  ].forEach(ensureExists);

  ensureContains(setupRoute, "SendingIdentitySetupWizardScreen", "wizard route wiring");
  ensureContains(detailRoute, "SendingIdentityDetailScreen", "detail route screen wiring");

  ensureContains(listScreen, "/setup", "list deep link to setup wizard");
  ensureContains(detailScreen, "/setup", "detail deep link to setup wizard");
  ensureContains(createScreen, "/setup", "create flow redirects to setup wizard");

  ensureContains(apiClient, "provisionDns(identityId: string", "dns provision api method consumed by UX");
  ensureContains(apiClient, "verifyDns(identityId: string", "dns verify api method consumed by UX");
  ensureContains(apiClient, "getDnsRecords(identityId: string)", "dns records api method consumed by UX");
  ensureContains(apiClient, "getDnsCheckRuns(identityId: string)", "dns check-runs api method consumed by UX");
  ensureContains(apiClient, "getDnsSummary(identityId: string)", "dns summary api method consumed by UX");

  ensureContains(wizardScreen, "Identity basics", "wizard basics step");
  ensureContains(wizardScreen, "DNS record generation", "wizard dns generation step");
  ensureContains(wizardScreen, "Verification", "wizard verification step");
  ensureContains(wizardScreen, "Warmup and policy", "wizard warmup step");
  ensureContains(wizardScreen, "Activation gate", "wizard activation gate step");

  ensureContains(wizardScreen, "Manual recheck", "verification manual recheck CTA");
  ensureContains(wizardScreen, "describeDataAge", "data-age hint usage for verification freshness");
  ensureContains(wizardScreen, "activationGateMet", "record-backed activation gating signal");
  ensureContains(wizardScreen, "Break-glass reason", "break-glass reason capture UX");

  ensureContains(detailScreen, "activationGateMet", "detail activation gate visibility");
  ensureContains(detailScreen, "break-glass", "detail break-glass flow");
  ensureContains(listScreen, "Activation is blocked by DNS readiness gate", "list-level activation gate explanation");

  ensureContains(
    "package.json",
    "step93:sending-identity-setup-wizard-dns-verification-ux-and-activation-gate",
    "step93 script wiring"
  );
  ensureContains(
    "package.json",
    "verify:step93-sending-identity-setup-wizard-dns-verification-ux-and-activation-gate",
    "verify step93 script wiring"
  );

  console.log("verify-step-93-sending-identity-setup-wizard-dns-verification-ux-and-activation-gate:ok", {
    verified: [
      wizardScreen,
      detailScreen,
      listScreen,
      createScreen,
      apiClient,
      setupRoute,
      detailRoute,
      "package.json"
    ]
  });
}

main();

