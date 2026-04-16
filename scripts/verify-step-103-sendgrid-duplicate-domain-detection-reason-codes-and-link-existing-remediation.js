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
  const adapter = "services/api/src/modules/sending-identities/provider-auth-providers/sendgrid-authenticated-domain.adapter.ts";
  const identitiesService = "services/api/src/modules/sending-identities/sending-identities.service.ts";
  const rootPackage = "package.json";

  [adapter, identitiesService, rootPackage].forEach(ensureExists);

  ensureContains(adapter, "normalizeProvisionFailure", "duplicate-domain normalization helper");
  ensureContains(adapter, "readProviderErrorMessages", "provider error parsing helper");
  ensureContains(adapter, "sendgrid_provider_domain_already_exists", "stable duplicate-domain reason code");
  ensureContains(adapter, "LINK_EXISTING_AUTHENTICATED_DOMAIN", "duplicate-domain remediation action");
  ensureContains(adapter, "Use link-existing with the existing authenticated domain ID.", "duplicate-domain remediation hint");
  ensureContains(adapter, "already exists", "duplicate-domain message matcher");
  ensureContains(adapter, "domain", "duplicate-domain matcher domain token");

  ensureContains(
    identitiesService,
    "sending_identity.sendgrid_provider_provision_failed_duplicate_domain",
    "normalized duplicate-domain failure event"
  );
  ensureContains(identitiesService, "sendgrid_provider_domain_already_exists", "duplicate-domain reason-code handling");
  ensureContains(identitiesService, "providerStatusCode", "duplicate-domain evidence status code");
  ensureContains(identitiesService, "providerMessage", "duplicate-domain evidence provider message");
  ensureContains(identitiesService, "remediationHint", "duplicate-domain evidence remediation hint");
  ensureContains(identitiesService, "providerErrors", "duplicate-domain evidence parsed provider errors");

  ensureContains(
    rootPackage,
    "step103:sendgrid-duplicate-domain-detection-reason-codes-and-link-existing-remediation",
    "step103 script wiring"
  );
  ensureContains(
    rootPackage,
    "verify:step103-sendgrid-duplicate-domain-detection-reason-codes-and-link-existing-remediation",
    "verify step103 script wiring"
  );

  console.log("verify-step-103-sendgrid-duplicate-domain-detection-reason-codes-and-link-existing-remediation:ok", {
    verified: [adapter, identitiesService, rootPackage]
  });
}

main();

