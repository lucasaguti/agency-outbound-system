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

function ensureNotContains(file, needle, label) {
  const text = fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
  if (text.includes(needle)) {
    throw new Error(`Found unexpected ${label} in ${file}`);
  }
}

function main() {
  const envSchema = "packages/config/src/env.ts";
  const dnsService = "services/api/src/modules/sending-identities/sending-identity-dns.service.ts";
  const identitiesService = "services/api/src/modules/sending-identities/sending-identities.service.ts";
  const verificationService = "services/api/src/modules/sending-identities/sending-identity-dns-verification.service.ts";
  const envExample = ".env.example";
  const rootPackage = "package.json";

  [envSchema, dnsService, identitiesService, verificationService, envExample, rootPackage].forEach(ensureExists);

  ensureContains(envSchema, "DEFAULT_DMARC_RUA_MAILBOX", "DMARC mailbox env schema key");
  ensureContains(envSchema, "dmarc@bayesite.com", "DMARC mailbox default");
  ensureContains(envExample, "DEFAULT_DMARC_RUA_MAILBOX=dmarc@bayesite.com", "DMARC mailbox env example");

  ensureContains(dnsService, "resolveDmarcRuaMailbox", "config-backed DMARC mailbox resolver in expected records template");
  ensureContains(dnsService, "DEFAULT_DMARC_RUA_MAILBOX", "env-backed DMARC mailbox read");
  ensureContains(dnsService, "rua=mailto:${dmarcRuaMailbox}", "DMARC expected template from configured mailbox");

  ensureContains(identitiesService, "resolveDmarcRuaMailbox", "legacy seeding DMARC resolver");
  ensureContains(identitiesService, "DEFAULT_DMARC_RUA_MAILBOX", "legacy seeding env-backed DMARC mailbox");
  ensureContains(identitiesService, "rua=mailto:${dmarcRuaMailbox}", "legacy seeding DMARC expected template alignment");

  ensureContains(
    verificationService,
    "dmarc_template_mismatch_configured_policy",
    "explicit DMARC configured-policy mismatch reason code"
  );

  ensureNotContains(dnsService, "rua=mailto:postmaster@", "stale hardcoded postmaster DMARC expectation in DNS service");
  ensureNotContains(
    identitiesService,
    "rua=mailto:postmaster@",
    "stale hardcoded postmaster DMARC expectation in identities service"
  );

  ensureContains(
    rootPackage,
    "step101:dns-expected-record-template-alignment-and-dmarc-policy-configuration",
    "step101 script wiring"
  );
  ensureContains(
    rootPackage,
    "verify:step101-dns-expected-record-template-alignment-and-dmarc-policy-configuration",
    "verify step101 script wiring"
  );

  console.log("verify-step-101-dns-expected-record-template-alignment-and-dmarc-policy-configuration:ok", {
    verified: [envSchema, dnsService, identitiesService, verificationService, envExample, rootPackage]
  });
}

main();

