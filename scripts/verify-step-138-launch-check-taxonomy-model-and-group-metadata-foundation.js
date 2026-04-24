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

function main() {
  const taxonomy = "services/api/src/modules/campaigns/launch-check-taxonomy.ts";
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const packageJson = "package.json";

  [taxonomy, campaignsService, packageJson].forEach(ensureExists);

  // Canonical taxonomy model.
  ensureContains(taxonomy, 'export type LaunchCheckTier = "REQUIRED" | "OPTIONAL";', "launch check tier model");
  ensureContains(taxonomy, 'export type LaunchCheckCategory =', "launch check category model");
  ensureContains(taxonomy, '"lead_readiness"', "required lead_readiness category");
  ensureContains(taxonomy, '"message_readiness"', "required message_readiness category");
  ensureContains(taxonomy, '"delivery_readiness"', "required delivery_readiness category");
  ensureContains(taxonomy, '"launch_authority_readiness"', "required launch_authority_readiness category");
  ensureContains(taxonomy, '"strategy_governance"', "optional strategy_governance category");
  ensureContains(taxonomy, '"copy_governance"', "optional copy_governance category");
  ensureContains(taxonomy, '"playbook_governance"', "optional playbook_governance category");
  ensureContains(taxonomy, '"preset_governance"', "optional preset_governance category");
  ensureContains(taxonomy, '"offer_governance"', "optional offer_governance category");
  ensureContains(taxonomy, '"optimization_signals"', "optional optimization_signals category");
  ensureContains(taxonomy, "export interface LaunchCheckDefinition", "launch check definition contract");
  ensureContains(taxonomy, "export interface LaunchCheckEvaluation", "launch check evaluation contract");
  ensureContains(taxonomy, "export interface LaunchCheckTaxonomyEnvelope", "taxonomy envelope contract");
  ensureContains(taxonomy, "export const LAUNCH_CHECK_DEFINITIONS", "centralized check definition map");
  ensureContains(taxonomy, "contacts_available_via_allowed_source", "flat key mapping groundwork");
  ensureContains(taxonomy, "copy_review_status", "copy governance mapping groundwork");
  ensureContains(taxonomy, "approved_playbook_version", "playbook governance mapping groundwork");
  ensureContains(taxonomy, "approved_sequence_preset", "preset governance mapping groundwork");
  ensureContains(taxonomy, "export function buildLaunchCheckTaxonomyEnvelope", "grouped envelope builder");

  // Compatibility foundation in launch-check execution.
  ensureContains(campaignsService, "const checks = [", "legacy flat checks list retained");
  ensureContains(campaignsService, "const taxonomyChecks = checks.map", "taxonomy evaluation mapping");
  ensureContains(campaignsService, "const taxonomy = buildLaunchCheckTaxonomyEnvelope", "taxonomy grouped envelope derivation");
  ensureContains(campaignsService, "checks,", "legacy flat checks output retained");
  ensureContains(campaignsService, "taxonomy", "taxonomy output included alongside flat checks");

  // Script wiring.
  ensureContains(
    packageJson,
    "step138:launch-check-taxonomy-model-and-group-metadata-foundation",
    "step138 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step138-launch-check-taxonomy-model-and-group-metadata-foundation",
    "verify:step138 script wiring"
  );

  console.log("verify-step-138-launch-check-taxonomy-model-and-group-metadata-foundation:ok", {
    verified: [taxonomy, campaignsService, packageJson]
  });
}

main();

