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
  const adapterTypes = "apps/web-console/src/features/admin/shared/api/admin-adapter-types.ts";
  const sequencePresetsApi = "apps/web-console/src/features/admin/sequence-presets/api/sequence-presets-api.ts";
  const referenceApi = "apps/web-console/src/features/admin/reference/api/admin-reference-api.ts";
  const clientsApi = "apps/web-console/src/features/admin/clients/api/clients-api.ts";
  const clientProfileNormalizer = "apps/web-console/src/features/admin/shared/api/client-profile-normalizer.ts";
  const packageJson = "package.json";

  [adapterTypes, sequencePresetsApi, referenceApi, clientsApi, clientProfileNormalizer, packageJson].forEach(ensureExists);

  ensureContains(adapterTypes, "export type SequencePresetAdapter", "shared sequence preset adapter contract");
  ensureContains(adapterTypes, "name: string", "canonical sequence preset name contract");
  ensureContains(adapterTypes, "export type ClientProfileAdapter", "shared client profile adapter contract");
  ensureContains(adapterTypes, "displayLabel: string", "canonical client profile displayLabel contract");

  ensureContains(sequencePresetsApi, "export type SequencePresetRecord = SequencePresetAdapter", "typed sequence preset record alias");
  ensureContains(sequencePresetsApi, "function normalizeSequencePresetRecord(record: AdminAdapterRecord): SequencePresetAdapter", "typed sequence preset normalizer signature");
  ensureContains(sequencePresetsApi, "name: readOptionalText(record.name) ?? readOptionalText(record.presetName)", "canonical sequence preset name compatibility mapping");
  ensureContains(sequencePresetsApi, "request<AdminAdapterRecord[]>(\"/sequence-presets\")", "typed sequence preset list request wrapper");

  ensureContains(clientProfileNormalizer, "export type ClientProfileRecord = ClientProfileAdapter", "typed client profile record alias");
  ensureContains(clientProfileNormalizer, "function normalizeClientProfileRecord(record: AdminAdapterRecord): ClientProfileAdapter", "typed client profile normalizer signature");
  ensureContains(clientProfileNormalizer, "displayLabel: readText(record.displayLabel) ?? computeClientProfileDisplayLabel(record)", "canonical displayLabel normalization");

  ensureContains(referenceApi, "import type { AdminAdapterRecord, ClientProfileAdapter }", "reference API typed adapter import");
  ensureContains(referenceApi, "rows.map(normalizeClientProfileRecord)", "reference API typed client profile normalization");

  ensureContains(clientsApi, "import type { AdminAdapterRecord, ClientOnboardingAdapter, ClientProfileAdapter }", "clients API typed adapter imports");
  ensureContains(clientsApi, "export type ClientOnboardingRecord = ClientOnboardingAdapter", "typed onboarding adapter alias");
  ensureContains(clientsApi, "const normalizedDependencySummaries", "typed onboarding dependency summary normalization");
  ensureContains(clientsApi, "request<AdminAdapterRecord>(`/clients/${clientId}/onboarding`)", "typed onboarding request wrapper");

  ensureNotContains(sequencePresetsApi, "export type SequencePresetRecord = Record<string, unknown>", "legacy broad sequence preset record alias");
  ensureNotContains(clientProfileNormalizer, "export type ClientProfileRecord = Record<string, unknown>", "legacy broad client profile record alias");
  ensureNotContains(clientsApi, "export type ClientOnboardingRecord = Record<string, unknown>", "legacy broad onboarding record alias");

  ensureContains(
    packageJson,
    "step120:typed-response-adapters-and-canonical-label-contract-hardening",
    "step120 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step120-typed-response-adapters-and-canonical-label-contract-hardening",
    "verify step120 script wiring"
  );

  console.log("verify-step-120-typed-response-adapters-and-canonical-label-contract-hardening:ok", {
    verified: [adapterTypes, sequencePresetsApi, referenceApi, clientsApi, clientProfileNormalizer, packageJson]
  });
}

main();
