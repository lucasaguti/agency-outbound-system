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
  const envFile = "packages/config/src/env.ts";
  const envExample = ".env.example";
  const adapter = "services/api/src/modules/sending-identities/provider-auth-providers/sendgrid-authenticated-domain.adapter.ts";
  const service = "services/api/src/modules/sending-identities/sending-identities.service.ts";
  const packageJson = "package.json";

  [envFile, envExample, adapter, service, packageJson].forEach(ensureExists);

  ensureContains(envFile, "SENDGRID_AUTO_LINK_EXISTING_ON_DUPLICATE_DOMAIN", "auto-link env schema flag");
  ensureContains(envExample, "SENDGRID_AUTO_LINK_EXISTING_ON_DUPLICATE_DOMAIN=false", "auto-link env example default");

  ensureContains(adapter, "discoverExistingAuthenticatedDomainMatch", "existing-domain discovery helper");
  ensureContains(adapter, "listAuthenticatedDomains", "SendGrid authenticated-domain list helper");
  ensureContains(adapter, "findExactDomainSubdomainMatch", "exact domain/subdomain matcher");
  ensureContains(adapter, "normalizeDnsLabel", "deterministic normalization helper");

  ensureContains(service, "SENDGRID_AUTO_LINK_EXISTING_ON_DUPLICATE_DOMAIN", "feature-flag gated auto-link");
  ensureContains(service, "sending_identity.sendgrid_provider_existing_domain_discovered", "discovery event");
  ensureContains(service, "sending_identity.sendgrid_provider_existing_domain_auto_linked", "auto-link success event");
  ensureContains(service, "sending_identity.sendgrid_provider_existing_domain_auto_link_skipped", "auto-link skipped event");
  ensureContains(service, "autoLinkAttempted", "auto-link attempted evidence");
  ensureContains(service, "autoLinkMatched", "auto-link matched evidence");
  ensureContains(service, "autoLinkAmbiguous", "auto-link ambiguity evidence");
  ensureContains(service, "fallbackReason", "auto-link fallback reason evidence");

  ensureContains(
    packageJson,
    "step104:sendgrid-existing-authenticated-domain-discovery-auto-match-and-auto-link",
    "step104 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step104-sendgrid-existing-authenticated-domain-discovery-auto-match-and-auto-link",
    "verify step104 script wiring"
  );

  console.log("verify-step-104-sendgrid-existing-authenticated-domain-discovery-auto-match-and-auto-link:ok", {
    verified: [envFile, envExample, adapter, service, packageJson]
  });
}

main();

