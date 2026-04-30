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
  const sequenceApi = "apps/web-console/src/features/admin/sequence-presets/api/sequence-presets-api.ts";
  const adminReferenceApi = "apps/web-console/src/features/admin/reference/api/admin-reference-api.ts";
  const clientsApi = "apps/web-console/src/features/admin/clients/api/clients-api.ts";
  const clientProfileNormalizer = "apps/web-console/src/features/admin/shared/api/client-profile-normalizer.ts";
  const packageJson = "package.json";

  [sequenceApi, adminReferenceApi, clientsApi, clientProfileNormalizer, packageJson].forEach(ensureExists);

  ensureContains(sequenceApi, "normalizeSequencePresetRecord", "sequence preset boundary normalizer");
  ensureContains(sequenceApi, "name: readOptionalText(record.name) ?? readOptionalText(record.presetName)", "name fallback normalization");
  ensureContains(sequenceApi, "rows.map(normalizeSequencePresetRecord)", "list() normalizer reuse");
  ensureContains(sequenceApi, ".then(normalizeSequencePresetRecord)", "single-record normalizer reuse");

  ensureContains(clientProfileNormalizer, "computeClientProfileDisplayLabel", "shared display-label helper");
  ensureContains(clientProfileNormalizer, "readText(record.displayName)", "displayLabel precedence displayName");
  ensureContains(clientProfileNormalizer, "readText(record.offerSummary)", "displayLabel precedence offerSummary");
  ensureContains(clientProfileNormalizer, "readText(record.industryFocus)", "displayLabel precedence industryFocus");
  ensureContains(clientProfileNormalizer, "readText(record.timezone)", "displayLabel precedence timezone");
  ensureContains(clientProfileNormalizer, "Profile ${readText(record.id) ?? \"unknown\"}", "displayLabel final fallback");
  ensureContains(clientProfileNormalizer, "displayLabel:", "displayLabel exposure");

  ensureContains(adminReferenceApi, "rows.map(normalizeClientProfileRecord)", "admin reference client-profile list normalization");

  ensureContains(clientsApi, "normalizeClientOnboardingRecord", "clients onboarding normalizer");
  ensureContains(clientsApi, "normalizeClientProfileRecord(activeProfile", "onboarding activeProfile normalization");
  ensureContains(clientsApi, "normalizeClientProfileRecord(dependencyActiveProfile)", "dependency summary activeProfile normalization");
  ensureContains(clientsApi, ".then(normalizeClientOnboardingRecord)", "onboarding API normalization wiring");

  ensureContains(
    packageJson,
    "step118:sequence-preset-and-client-profile-api-boundary-normalization-compat-layer",
    "step118 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step118-sequence-preset-and-client-profile-api-boundary-normalization-compat-layer",
    "verify step118 script wiring"
  );

  console.log("verify-step-118-sequence-preset-and-client-profile-api-boundary-normalization-compat-layer:ok", {
    verified: [sequenceApi, adminReferenceApi, clientsApi, clientProfileNormalizer, packageJson]
  });
}

main();

