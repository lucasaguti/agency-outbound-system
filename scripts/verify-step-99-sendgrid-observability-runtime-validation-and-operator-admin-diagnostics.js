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
  const systemOpsService = "services/api/src/modules/system-operations/system-operations.service.ts";
  const sendingIdentitiesService = "services/api/src/modules/sending-identities/sending-identities.service.ts";
  const reasonRouting = "apps/web-console/src/lib/observability/reason-code-routing.ts";
  const runtimeMatrix = "docs/operations/runtime-validation-matrix.md";
  const dnsRolloutDoc = "docs/operations/sending-identity-dns-rollout-compatibility.md";
  const operatorGuide = "docs/operations/operator-system-operations-guide.md";
  const setupWizard = "apps/web-console/src/features/admin/sending-identities/sending-identity-setup-wizard-screen.tsx";
  const detailScreen = "apps/web-console/src/features/admin/sending-identities/sending-identity-detail-screen.tsx";

  [
    systemOpsService,
    sendingIdentitiesService,
    reasonRouting,
    runtimeMatrix,
    dnsRolloutDoc,
    operatorGuide,
    setupWizard,
    detailScreen,
    "package.json"
  ].forEach(ensureExists);

  [
    "sendgrid_identity_unconfigured",
    "sendgrid_identity_auth_pending",
    "sendgrid_identity_auth_failed",
    "sendgrid_identity_sync_stale",
    "sendgrid_identity_activation_blocked",
    "sendgrid_identity_provider_mismatch"
  ].forEach((reasonCode) => {
    ensureContains(systemOpsService, reasonCode, `system health provider reason code ${reasonCode}`);
    ensureContains(reasonRouting, reasonCode, `reason-code routing for ${reasonCode}`);
  });

  ensureContains(systemOpsService, "providerType: \"SENDGRID\"", "SENDGRID-scoped health collection");
  ensureContains(systemOpsService, "providerAuthStatus: \"VERIFIED\"", "provider-ready precedence in DNS blockers");

  ensureContains(sendingIdentitiesService, "sending_identity.provider_sendgrid_provision_requested", "provider provision requested event");
  ensureContains(sendingIdentitiesService, "sending_identity.activation_blocked_provider", "provider activation blocked event");

  ensureContains(runtimeMatrix, "RUNTIME99-SENDGRID-001", "runtime matrix row for provider readiness reasons");
  ensureContains(runtimeMatrix, "RUNTIME99-SENDGRID-002", "runtime matrix row for timeline normalization");
  ensureContains(runtimeMatrix, "RUNTIME99-SENDGRID-003", "runtime matrix row for diagnostics/docs");

  ensureContains(dnsRolloutDoc, "DNS-ready vs provider-ready", "DNS vs provider readiness distinction guidance");
  ensureContains(dnsRolloutDoc, "Break-glass is activation-only.", "break-glass policy clarification");
  ensureContains(dnsRolloutDoc, "sendgrid_identity_activation_blocked", "provider reason code documentation");

  ensureContains(operatorGuide, "SendGrid sending-identity diagnostics (Step 99)", "operator diagnostics section");
  ensureContains(operatorGuide, "sending_identity.provider_sendgrid_sync_failed", "provider event troubleshooting guidance");

  ensureContains(setupWizard, "Open provider timeline diagnostics", "wizard provider-focused diagnostics copy");
  ensureContains(detailScreen, "Provider timeline diagnostics", "detail provider-focused diagnostics copy");

  ensureContains("package.json", "step99:sendgrid-observability-runtime-validation-and-operator-admin-diagnostics", "step99 script wiring");
  ensureContains(
    "package.json",
    "verify:step99-sendgrid-observability-runtime-validation-and-operator-admin-diagnostics",
    "verify step99 script wiring"
  );

  console.log("verify-step-99-sendgrid-observability-runtime-validation-and-operator-admin-diagnostics:ok", {
    verified: [
      systemOpsService,
      sendingIdentitiesService,
      reasonRouting,
      runtimeMatrix,
      dnsRolloutDoc,
      operatorGuide,
      setupWizard,
      detailScreen,
      "package.json"
    ]
  });
}

main();

