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
  const dnsService = "services/api/src/modules/sending-identities/sending-identity-dns.service.ts";
  const verificationService = "services/api/src/modules/sending-identities/sending-identity-dns-verification.service.ts";
  const identitiesService = "services/api/src/modules/sending-identities/sending-identities.service.ts";
  const systemOpsService = "services/api/src/modules/system-operations/system-operations.service.ts";
  const wizardScreen = "apps/web-console/src/features/admin/sending-identities/sending-identity-setup-wizard-screen.tsx";
  const detailScreen = "apps/web-console/src/features/admin/sending-identities/sending-identity-detail-screen.tsx";
  const reasonRouting = "apps/web-console/src/lib/observability/reason-code-routing.ts";
  const runtimeRegression = "scripts/step94-sending-identity-dns-observability-health-regression.js";
  const rolloutDoc = "docs/operations/sending-identity-dns-rollout-compatibility.md";
  const setupDoc = "docs/operations/domain-setup-checklist.md";

  [
    dnsService,
    verificationService,
    identitiesService,
    systemOpsService,
    wizardScreen,
    detailScreen,
    reasonRouting,
    runtimeRegression,
    rolloutDoc,
    setupDoc,
    "package.json"
  ].forEach(ensureExists);

  ensureContains(dnsService, "sending_identity.dns_provision_requested", "normalized dns provision requested event");
  ensureContains(dnsService, "sending_identity.dns_provision_completed", "normalized dns provision completed event");
  ensureContains(verificationService, "sending_identity.dns_verify_started", "normalized dns verify started event");
  ensureContains(verificationService, "sending_identity.dns_verified", "normalized dns verified event");
  ensureContains(verificationService, "sending_identity.dns_verify_failed", "normalized dns verify failed event");
  ensureContains(identitiesService, "sending_identity.activation_blocked_dns", "activation blocked dns event");
  ensureContains(identitiesService, "sending_identity.activation_ready", "activation ready event");

  ensureContains(systemOpsService, "collectSendingIdentityDnsHealth", "system ops dns health aggregation method");
  ensureContains(systemOpsService, "dns_identity_verification_failure", "dns verification reason code");
  ensureContains(systemOpsService, "dns_verification_stale", "dns stale reason code");
  ensureContains(systemOpsService, "dns_auth_misconfigured", "dns auth misconfigured reason code");
  ensureContains(systemOpsService, "dns_activation_blocked", "dns activation blocked reason code");
  ensureContains(systemOpsService, "dns_provisioning_repeated_failures", "dns repeated provisioning failures reason code");

  ensureContains(wizardScreen, "Open timeline diagnostics", "wizard timeline diagnostics link");
  ensureContains(wizardScreen, "Open system health diagnostics", "wizard system health diagnostics link");
  ensureContains(detailScreen, "Timeline diagnostics", "detail timeline diagnostics link");
  ensureContains(detailScreen, "System health diagnostics", "detail system health diagnostics link");
  ensureContains(reasonRouting, "dns_identity_verification_failure", "reason routing for dns verification failure");

  ensureContains(runtimeRegression, "step94-sending-identity-dns-observability-health-regression:ok", "step94 runtime regression output");
  ensureContains(rolloutDoc, "legacy boolean-only auth", "legacy compatibility guidance");
  ensureContains(rolloutDoc, "break-glass", "break-glass guidance");
  ensureContains(setupDoc, "Step 94", "step94 setup checklist updates");

  ensureContains(
    "package.json",
    "step94:sending-identity-dns-observability-health-integration-runtime-validation-and-rollout",
    "step94 script wiring"
  );
  ensureContains(
    "package.json",
    "verify:step94-sending-identity-dns-observability-health-integration-runtime-validation-and-rollout",
    "verify step94 script wiring"
  );

  console.log("verify-step-94-sending-identity-dns-observability-health-integration-runtime-validation-and-rollout:ok", {
    verified: [
      dnsService,
      verificationService,
      identitiesService,
      systemOpsService,
      wizardScreen,
      detailScreen,
      reasonRouting,
      runtimeRegression,
      rolloutDoc,
      setupDoc,
      "package.json"
    ]
  });
}

main();

