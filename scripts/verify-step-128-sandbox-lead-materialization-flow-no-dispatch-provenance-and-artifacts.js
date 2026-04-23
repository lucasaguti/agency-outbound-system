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
    throw new Error(`Did not expect ${label} in ${file}`);
  }
}

function main() {
  const sandboxServiceFile = "services/api/src/modules/campaign-sandbox/campaign-sandbox.service.ts";
  const materializationServiceFile = "services/api/src/modules/lead-materialization/lead-materialization.service.ts";
  const handoffFile = "services/api/src/modules/ingestion/candidate-outbound-handoff.service.ts";
  const packageJson = "package.json";

  [sandboxServiceFile, materializationServiceFile, handoffFile, packageJson].forEach(ensureExists);

  ensureContains(sandboxServiceFile, "sandbox.runtime.lead-materialization-summary", "materialization summary artifact");
  ensureContains(sandboxServiceFile, "sandbox.runtime.lead-materialization-trace", "materialization trace artifact");
  ensureContains(sandboxServiceFile, "campaign_sandbox_lead_materialization_evaluated", "materialization event");

  ensureContains(sandboxServiceFile, "PREEXISTING_CANONICAL", "preexisting canonical lineage");
  ensureContains(sandboxServiceFile, "MATERIALIZED_AT_START", "materialized-at-start lineage");
  ensureContains(sandboxServiceFile, "IMPORTED", "imported sourcePath");
  ensureContains(sandboxServiceFile, "DISCOVERY", "discovery sourcePath reserved label");
  ensureContains(sandboxServiceFile, "RESEARCH_MATERIALIZED_AT_START", "research sourcePath");
  ensureContains(sandboxServiceFile, "SYNTHETIC_INPUT", "synthetic sourcePath");
  ensureContains(sandboxServiceFile, "reservedSourcePaths: [\"DISCOVERY\"]", "discovery reserved-but-not-emitted marker");
  ensureNotContains(sandboxServiceFile, "sourcePath: \"DISCOVERY\"", "direct discovery emission");

  ensureContains(sandboxServiceFile, "dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH", "no-dispatch invariants");
  ensureContains(materializationServiceFile, "sourcePath: \"RESEARCH_MATERIALIZED_AT_START\"", "materialization sourcePath in service output");
  ensureContains(handoffFile, "missing_canonical_contact", "canonical handoff guard preserved");

  ensureContains(
    packageJson,
    "step128:sandbox-lead-materialization-flow-no-dispatch-provenance-and-artifacts",
    "step128 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step128-sandbox-lead-materialization-flow-no-dispatch-provenance-and-artifacts",
    "verify:step128 script wiring"
  );

  console.log("verify-step-128-sandbox-lead-materialization-flow-no-dispatch-provenance-and-artifacts:ok", {
    verified: [sandboxServiceFile, materializationServiceFile, handoffFile, packageJson]
  });
}

main();

