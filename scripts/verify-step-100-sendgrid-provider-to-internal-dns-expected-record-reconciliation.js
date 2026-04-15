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
  const identitiesService = "services/api/src/modules/sending-identities/sending-identities.service.ts";

  [dnsService, identitiesService, "package.json"].forEach(ensureExists);

  ensureContains(dnsService, "reconcileProviderExpectedDnsRecords", "provider dns reconcile helper");
  ensureContains(dnsService, "normalizeProviderExpectedRecord", "provider record normalization");
  ensureContains(dnsService, "normalizeExpectedValue", "TXT/CNAME value normalization");
  ensureContains(dnsService, "mapPurpose", "deterministic purpose mapping");
  ensureContains(dnsService, "pending-provider-target.example.invalid", "placeholder replacement rule");
  ensureContains(dnsService, "createdCount", "reconcile created counter");
  ensureContains(dnsService, "updatedCount", "reconcile updated counter");
  ensureContains(dnsService, "unchangedCount", "reconcile unchanged counter");
  ensureContains(dnsService, "replacedCount", "reconcile replaced counter");

  ensureContains(identitiesService, "sending_identity.provider_dns_reconciled", "reconcile success evidence event");
  ensureContains(identitiesService, "sending_identity.provider_dns_reconcile_failed", "reconcile failure evidence event");
  ensureContains(identitiesService, "reconcileProviderExpectedDnsRecords", "reconcile wired into provider operation");
  ensureContains(identitiesService, "verifyRecords(", "immediate verify trigger after reconcile");
  ensureContains(identitiesService, "sendgrid_provider_dns_reconcile_verify_partial", "partial-success reason code");
  ensureContains(identitiesService, "sendgrid_provider_dns_reconcile_verify_failed", "verify failure reason code");

  ensureContains(
    "package.json",
    "step100:sendgrid-provider-to-internal-dns-expected-record-reconciliation",
    "step100 script wiring"
  );
  ensureContains(
    "package.json",
    "verify:step100-sendgrid-provider-to-internal-dns-expected-record-reconciliation",
    "verify step100 script wiring"
  );

  console.log("verify-step-100-sendgrid-provider-to-internal-dns-expected-record-reconciliation:ok", {
    verified: [dnsService, identitiesService, "package.json"]
  });
}

main();

