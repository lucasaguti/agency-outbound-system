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
  const taxonomyFile = "services/api/src/modules/campaigns/launch-check-taxonomy.ts";
  const campaignsServiceFile = "services/api/src/modules/campaigns/campaigns.service.ts";
  const packageJson = "package.json";

  [taxonomyFile, campaignsServiceFile, packageJson].forEach(ensureExists);

  // Explicit dual-output rollout bridge contract.
  ensureContains(
    taxonomyFile,
    "export const LAUNCH_CHECK_DUAL_OUTPUT_BRIDGE_CONTRACT =",
    "dual-output bridge contract export"
  );
  ensureContains(
    taxonomyFile,
    'id: "launch-check-dual-output-migration-bridge.v1.5"',
    "dual-output bridge contract id"
  );
  ensureContains(
    taxonomyFile,
    'canonicalSource: "grouped_taxonomy_envelope"',
    "grouped taxonomy canonical source marker"
  );
  ensureContains(
    taxonomyFile,
    'compatibilityOutput: "legacy_flat_checks"',
    "legacy flat checks compatibility output marker"
  );
  ensureContains(
    taxonomyFile,
    "requiredPassedAuthoritative: true",
    "requiredPassed authority marker"
  );
  ensureContains(
    taxonomyFile,
    "traceabilityBetweenFlatAndGrouped: true",
    "flat/grouped traceability marker"
  );

  // runLaunchChecks dual-output stability and contract projection.
  ensureContains(campaignsServiceFile, "const taxonomy = buildLaunchCheckTaxonomyEnvelope(policyChecks);", "taxonomy envelope generation");
  ensureContains(campaignsServiceFile, "passed: requiredPassed", "requiredPassed authoritative gate output");
  ensureContains(campaignsServiceFile, "checks,", "legacy checks compatibility output");
  ensureContains(campaignsServiceFile, "taxonomy,", "grouped taxonomy output");
  ensureContains(campaignsServiceFile, "dualOutputBridgeContract:", "dual-output bridge contract response field");
  ensureContains(
    campaignsServiceFile,
    "id: LAUNCH_CHECK_DUAL_OUTPUT_BRIDGE_CONTRACT.id",
    "bridge contract id exposed in launch checks output"
  );
  ensureContains(
    campaignsServiceFile,
    "stabilityGuarantees: LAUNCH_CHECK_DUAL_OUTPUT_BRIDGE_CONTRACT.stabilityGuarantees",
    "bridge stability guarantees exposed in launch checks output"
  );

  // Lifecycle compatibility references remain available during migration.
  ensureContains(campaignsServiceFile, "failedChecks: gateEvaluation.compatibilityFailedChecks", "legacy failed-check compatibility payload");

  // Script wiring.
  ensureContains(
    packageJson,
    "step168:dual-output-migration-bridge-stabilization-for-launch-checks",
    "step168 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step168-dual-output-migration-bridge-stabilization-for-launch-checks",
    "verify:step168 script wiring"
  );

  console.log("verify-step-168-dual-output-migration-bridge-stabilization-for-launch-checks:ok", {
    verified: [taxonomyFile, campaignsServiceFile, packageJson]
  });
}

main();

