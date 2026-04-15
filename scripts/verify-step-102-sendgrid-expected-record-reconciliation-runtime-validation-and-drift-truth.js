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
  const identitiesService = "services/api/src/modules/sending-identities/sending-identities.service.ts";
  const dnsService = "services/api/src/modules/sending-identities/sending-identity-dns.service.ts";
  const verificationService = "services/api/src/modules/sending-identities/sending-identity-dns-verification.service.ts";
  const runtimeMatrix = "docs/operations/runtime-validation-matrix.md";
  const rolloutGuide = "docs/operations/sending-identity-dns-rollout-compatibility.md";
  const packageJson = "package.json";

  [identitiesService, dnsService, verificationService, runtimeMatrix, rolloutGuide, packageJson].forEach(ensureExists);

  ensureContains(identitiesService, "reconcileProviderExpectedDnsRecords", "provider reconcile integration in provider operation");
  ensureContains(identitiesService, "sending_identity.provider_dns_reconciled", "provider reconcile success evidence event");
  ensureContains(identitiesService, "sending_identity.provider_dns_reconcile_failed", "provider reconcile verification-failure evidence event");
  ensureContains(identitiesService, "verifyRecords(", "verification trigger after reconcile");
  ensureContains(identitiesService, "sendgrid_provider_dns_drift_detected", "drift reason for real divergence");

  ensureContains(dnsService, "pending-provider-target.example.invalid", "placeholder DKIM sentinel input");
  ensureContains(dnsService, "replacedCount", "placeholder replacement tracking");
  ensureContains(dnsService, "resolveDmarcRuaMailbox", "config-backed DMARC expected mailbox resolver");
  ensureContains(dnsService, "DEFAULT_DMARC_RUA_MAILBOX", "DMARC expected mailbox env source");

  ensureContains(
    verificationService,
    "dmarc_template_mismatch_configured_policy",
    "explicit DMARC configured-policy mismatch diagnostic"
  );

  ensureContains(runtimeMatrix, "RUNTIME102-SENDGRID-001", "Step 102 runtime matrix check for reconcile truth");
  ensureContains(runtimeMatrix, "RUNTIME102-SENDGRID-002", "Step 102 runtime matrix check for DMARC policy alignment");
  ensureContains(runtimeMatrix, "RUNTIME102-SENDGRID-003", "Step 102 runtime matrix check for drift diagnostics trust");

  ensureContains(rolloutGuide, "Step 102 runtime drift-truth guidance", "Step 102 diagnostics guidance section");
  ensureContains(rolloutGuide, "provider not synced", "provider-not-synced triage state");
  ensureContains(rolloutGuide, "internal reconcile failed", "internal reconcile failed triage state");
  ensureContains(rolloutGuide, "live DNS mismatch", "live DNS mismatch triage state");
  ensureContains(rolloutGuide, "DMARC policy mismatch", "DMARC mismatch triage state");

  ensureContains(
    packageJson,
    "step102:sendgrid-expected-record-reconciliation-runtime-validation-and-drift-truth",
    "step102 command wiring"
  );
  ensureContains(
    packageJson,
    "verify:step102-sendgrid-expected-record-reconciliation-runtime-validation-and-drift-truth",
    "verify step102 command wiring"
  );

  console.log("verify-step-102-sendgrid-expected-record-reconciliation-runtime-validation-and-drift-truth:ok", {
    verified: [identitiesService, dnsService, verificationService, runtimeMatrix, rolloutGuide, packageJson]
  });
}

main();

