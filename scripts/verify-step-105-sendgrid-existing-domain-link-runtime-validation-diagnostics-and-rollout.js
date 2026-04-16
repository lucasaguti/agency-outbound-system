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
  const step103 = "scripts/verify-step-103-sendgrid-duplicate-domain-detection-reason-codes-and-link-existing-remediation.js";
  const step104 = "scripts/verify-step-104-sendgrid-existing-authenticated-domain-discovery-auto-match-and-auto-link.js";
  const adapter = "services/api/src/modules/sending-identities/provider-auth-providers/sendgrid-authenticated-domain.adapter.ts";
  const identitiesService = "services/api/src/modules/sending-identities/sending-identities.service.ts";
  const runtimeMatrix = "docs/operations/runtime-validation-matrix.md";
  const rolloutDoc = "docs/operations/sending-identity-dns-rollout-compatibility.md";
  const packageJson = "package.json";

  [step103, step104, adapter, identitiesService, runtimeMatrix, rolloutDoc, packageJson].forEach(ensureExists);

  ensureContains(step103, "sendgrid_provider_domain_already_exists", "step103 duplicate-domain reason-code verifier coverage");
  ensureContains(step103, "link-existing", "step103 remediation verifier coverage");

  ensureContains(step104, "sending_identity.sendgrid_provider_existing_domain_discovered", "step104 discovery verifier coverage");
  ensureContains(step104, "sending_identity.sendgrid_provider_existing_domain_auto_linked", "step104 auto-link success verifier coverage");
  ensureContains(step104, "sending_identity.sendgrid_provider_existing_domain_auto_link_skipped", "step104 safe skip verifier coverage");

  ensureContains(adapter, "sendgrid_provider_domain_already_exists", "duplicate-domain normalized reason code");
  ensureContains(adapter, "discoverExistingAuthenticatedDomainMatch", "existing-domain discovery helper");
  ensureContains(adapter, "findExactDomainSubdomainMatch", "exact match safety helper");

  ensureContains(identitiesService, "autoLinkMatched", "auto-link matched evidence semantics");
  ensureContains(identitiesService, "autoLinkAmbiguous", "auto-link ambiguity evidence semantics");
  ensureContains(identitiesService, "sending_identity.sendgrid_provider_existing_domain_auto_link_skipped", "explicit non-opaque skip event");

  ensureContains(runtimeMatrix, "RUNTIME105-SENDGRID-001", "step105 runtime matrix duplicate-domain remediation check");
  ensureContains(runtimeMatrix, "RUNTIME105-SENDGRID-002", "step105 runtime matrix safe auto-link check");
  ensureContains(runtimeMatrix, "RUNTIME105-SENDGRID-003", "step105 runtime matrix diagnostics/no-opaque-failure check");

  ensureContains(rolloutDoc, "Step 105 existing-domain recovery diagnostics and rollout guidance", "step105 ops diagnostics section");
  ensureContains(rolloutDoc, "sendgrid_provider_domain_already_exists", "step105 duplicate-domain diagnostics guidance");
  ensureContains(rolloutDoc, "no match", "step105 no-match guidance");
  ensureContains(rolloutDoc, "ambiguous", "step105 ambiguous-match guidance");
  ensureContains(rolloutDoc, "Auto-link success", "step105 auto-link success guidance");
  ensureContains(rolloutDoc, "manual `link-existing`", "step105 manual fallback guidance");

  ensureContains(
    packageJson,
    "step105:sendgrid-existing-domain-link-runtime-validation-diagnostics-and-rollout",
    "step105 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step105-sendgrid-existing-domain-link-runtime-validation-diagnostics-and-rollout",
    "verify step105 script wiring"
  );

  console.log("verify-step-105-sendgrid-existing-domain-link-runtime-validation-diagnostics-and-rollout:ok", {
    verified: [step103, step104, adapter, identitiesService, runtimeMatrix, rolloutDoc, packageJson]
  });
}

main();

