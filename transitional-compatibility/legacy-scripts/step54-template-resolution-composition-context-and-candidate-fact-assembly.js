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
    "services/api/src/modules/outbound-composition/composition-context-resolver.service.ts",
    "services/api/src/modules/outbound-composition/composition-fact-assembler.service.ts",
    "services/api/src/modules/outbound-composition/template-resolution.service.ts"
  ];

  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains(
    "packages/contracts/src/index.ts",
    "export interface CompositionContextEnvelope",
    "Composition context envelope contract"
  );

  ensureContains(
    "services/api/src/modules/outbound-composition/composition-context-resolver.service.ts",
    "resolveEnrollmentStepContext",
    "Context resolver entrypoint"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/composition-context-resolver.service.ts",
    "systemContext",
    "Context envelope system context"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/composition-context-resolver.service.ts",
    "candidateContext",
    "Context envelope candidate context"
  );

  ensureContains(
    "services/api/src/modules/outbound-composition/composition-fact-assembler.service.ts",
    "verifiedFacts",
    "Fact assembler verified facts partition"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/composition-fact-assembler.service.ts",
    "inferredFacts",
    "Fact assembler inferred facts partition"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/composition-fact-assembler.service.ts",
    "missingFacts",
    "Fact assembler missing facts partition"
  );

  ensureContains(
    "services/api/src/modules/outbound-composition/template-resolution.service.ts",
    "resolveTemplateForStep",
    "Template resolution deterministic chain"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/template-resolution.service.ts",
    '"campaign_primary"',
    "Template resolution source campaign_primary"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/template-resolution.service.ts",
    '"deterministic_fallback"',
    "Template resolution source deterministic_fallback"
  );

  ensureContains(
    "services/api/src/modules/outbound-composition/outbound-composition.controller.ts",
    '@Post("context")',
    "Context envelope endpoint"
  );

  console.log("step54-template-resolution-composition-context-and-candidate-fact-assembly:ok", {
    requiredFiles: requiredFiles.length,
    verified: ["context_envelope", "template_resolution_chain", "fact_partitions"]
  });
}

main();

