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
    "services/api/src/modules/outbound-composition/composition-provider.ts",
    "services/api/src/modules/outbound-composition/openai-outbound-composition-provider.service.ts",
    "services/api/src/modules/outbound-composition/outbound-composition-prompt-builder.service.ts",
    "services/api/src/modules/outbound-composition/outbound-composition-output-contract.service.ts",
    "services/api/src/modules/outbound-composition/llm-outbound-composer.service.ts",
    "services/api/src/modules/outbound-composition/candidate-composition.service.ts",
    "services/api/src/modules/outbound-composition/outbound-composition.controller.ts",
    "services/api/src/modules/outbound-composition/outbound-composition.service.ts"
  ];

  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains(
    "services/api/src/modules/outbound-composition/llm-outbound-composer.service.ts",
    "provider.invoke",
    "Provider-backed invocation path"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/llm-outbound-composer.service.ts",
    "promptBuilder.build",
    "Prompt builder usage"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/llm-outbound-composer.service.ts",
    "outputContract.validate",
    "Structured output contract validation"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/candidate-composition.service.ts",
    "llm_structured_output_validation_failed",
    "Explicit fallback reason code"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/candidate-composition.service.ts",
    "providerMetadata",
    "Provider evidence persistence"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/outbound-composition.controller.ts",
    "@Post(\"preview\")",
    "Preview harness endpoint"
  );

  console.log("verify-step-65-true-llm-composition:ok", {
    requiredFiles: requiredFiles.length,
    verified: [
      "provider_invocation_wired",
      "prompt_builder_wired",
      "structured_output_validation_wired",
      "explicit_fallback_reason_codes",
      "provider_evidence_persistence",
      "preview_harness_endpoint"
    ]
  });
}

main();

