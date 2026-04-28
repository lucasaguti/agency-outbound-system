/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function read(file) {
  return fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
}

function ensureExists(file) {
  if (!fs.existsSync(path.resolve(process.cwd(), file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const text = read(file);
  if (!text.includes(needle)) {
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function ensureNotContains(file, needle, label) {
  const text = read(file);
  if (text.includes(needle)) {
    throw new Error(`Unexpected ${label} in ${file}`);
  }
}

function main() {
  const resolver = "services/api/src/modules/campaigns/campaign-assembly-resolver.ts";
  const packageJson = "package.json";

  [resolver, packageJson].forEach(ensureExists);

  ensureNotContains(
    resolver,
    "Business campaign default binding requires resolvable client context",
    "legacy business client-anchor hard requirement"
  );
  ensureContains(resolver, "defaultBusinessNamespace", "business namespace provenance field");
  ensureContains(resolver, "defaultBusinessNamespaceClientId", "business namespace client provenance field");
  ensureContains(
    resolver,
    "resolveDefaultClientProfileIdForBusinessNamespace",
    "business namespace client-profile resolver"
  );
  ensureContains(
    resolver,
    "resolveDefaultOfferProfileIdForBusinessNamespace",
    "business namespace offer resolver"
  );
  ensureContains(
    resolver,
    "if (input.campaignType === CampaignType.AGENCY)",
    "agency explicit assembly guard retained"
  );

  ensureContains(packageJson, "step193:business-null-client-canonicalization-seam", "step193 script wiring");
  ensureContains(
    packageJson,
    "verify:step193-business-null-client-canonicalization-seam",
    "verify step193 script wiring"
  );

  console.log("verify-step-193-business-null-client-canonicalization-seam:ok", {
    verified: [resolver, packageJson]
  });
}

main();

