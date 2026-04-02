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
    "services/api/src/modules/outbound-composition/outbound-composition.module.ts",
    "services/api/src/modules/outbound-composition/outbound-composition.controller.ts",
    "services/api/src/modules/outbound-composition/outbound-composition.service.ts",
    "services/api/src/modules/outbound-composition/composition-context-resolver.service.ts",
    "services/api/src/modules/outbound-composition/template-resolution.service.ts",
    "services/api/src/modules/outbound-composition/candidate-composition.service.ts",
    "services/api/src/modules/outbound-composition/composition-safeguard.service.ts",
    "services/api/src/modules/outbound-composition/composition-artifact.service.ts"
  ];

  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains(
    "packages/db/prisma/schema.prisma",
    "model OutboundCompositionRun",
    "Outbound composition run model"
  );
  ensureContains(
    "packages/db/prisma/schema.prisma",
    "model RenderedOutboundArtifact",
    "Rendered outbound artifact model"
  );
  ensureContains(
    "packages/contracts/src/index.ts",
    "PROCESS_OUTBOUND_COMPOSITION",
    "Composition job contract"
  );
  ensureContains(
    "services/worker/src/main.ts",
    "resolveCompositionArtifact",
    "Worker composition seam"
  );
  ensureContains(
    "services/worker/src/main.ts",
    "renderedArtifactId",
    "Message artifact linkage"
  );
  ensureContains(
    "services/worker/src/main.ts",
    "compositionRunId",
    "Message composition run linkage"
  );

  const worker = read("services/worker/src/main.ts");
  if (
    worker.includes("subject: `Step ${nextStepNumber}`") ||
    worker.includes("bodyRendered: `Queued automated message for step ${nextStepNumber}.`")
  ) {
    fail("Legacy placeholder composition strings still present in processSequenceStep");
  }

  console.log("step53-llm-outbound-outreach-composer-architecture-and-runtime-boundaries:ok", {
    requiredFiles: requiredFiles.length,
    verified: ["schema_models", "contracts", "worker_composition_seam"]
  });
}

main();

