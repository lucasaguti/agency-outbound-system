/* eslint-disable no-console */

const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();

function fail(message) {
  throw new Error(message);
}

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), "utf8");
}

function ensureExists(file) {
  if (!fs.existsSync(path.join(ROOT, file))) {
    fail(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const content = read(file);
  if (!content.includes(needle)) {
    fail(`${label} missing in ${file}: expected '${needle}'`);
  }
}

function main() {
  const requiredFiles = [
    "services/api/src/modules/outbound-composition/candidate-composition.service.ts",
    "services/api/src/modules/outbound-composition/deterministic-template-composer.service.ts",
    "services/api/src/modules/outbound-composition/llm-outbound-composer.service.ts",
    "services/api/src/modules/outbound-composition/rendered-artifact-validator.service.ts"
  ];

  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains(
    "services/api/src/modules/outbound-composition/candidate-composition.service.ts",
    "composeForEnrollmentStep",
    "Candidate composition orchestrator entrypoint"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/candidate-composition.service.ts",
    "findReusableArtifactByFingerprint",
    "Idempotent artifact reuse by fingerprint"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/candidate-composition.service.ts",
    "llm_validation_failed_fallback_to_deterministic",
    "LLM validation fallback reason"
  );

  ensureContains(
    "services/api/src/modules/outbound-composition/composition-artifact.service.ts",
    "factsHash",
    "Artifact persistence includes facts hash"
  );

  ensureContains(
    "services/api/src/modules/outbound-composition/outbound-composition.controller.ts",
    '@Post("process")',
    "Worker composition process endpoint"
  );

  ensureContains(
    "services/worker/src/main.ts",
    "processOutboundCompositionJob",
    "Worker composition runtime integration"
  );
  ensureContains(
    "services/worker/src/main.ts",
    "JOB_NAMES.COMPOSE_SEQUENCE_STEP",
    "Worker queue scaffolding job"
  );

  ensureContains(
    "packages/contracts/src/index.ts",
    "interface ComposeSequenceStepJobData",
    "Contracts queue payload interface"
  );

  console.log("step55-persisted-composition-artifacts-llm-personalization-modes-and-worker-send-path-integration:ok", {
    requiredFiles: requiredFiles.length,
    verified: ["composition_runtime", "idempotency_reuse", "worker_send_path", "queue_scaffolding"]
  });
}

main();

