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
  const sharedFiles = [
    "scripts/runtime/shared/env.js",
    "scripts/runtime/shared/api.js",
    "scripts/runtime/shared/evidence.js",
    "scripts/runtime/shared/result-contract.js"
  ];
  sharedFiles.forEach(ensureExists);

  ensureContains("scripts/runtime/shared/result-contract.js", "status", "result status contract");
  ensureContains("scripts/runtime/shared/result-contract.js", "classification", "result classification contract");
  ensureContains("scripts/runtime/shared/result-contract.js", "reasonCodes", "result reasonCodes contract");
  ensureContains("scripts/runtime/shared/result-contract.js", "evidencePaths", "result evidencePaths contract");

  ensureExists("scripts/runtime/run-runtime-validation-bundle.js");
  ensureContains("scripts/runtime/run-runtime-validation-bundle.js", "mode === \"single\"", "single mode support");
  ensureContains("scripts/runtime/run-runtime-validation-bundle.js", "mode === \"group\"", "group mode support");
  ensureContains("scripts/runtime/run-runtime-validation-bundle.js", '"full"', "full mode support");

  ensureExists("docs/operations/runtime-validation-matrix.md");
  ensureContains("docs/operations/runtime-validation-matrix.md", "Shared result contract", "result contract section");
  ensureContains("docs/operations/runtime-validation-matrix.md", "Runtime execution groups", "execution groups section");

  ensureExists("artifacts/runtime-validation/.gitkeep");

  ensureContains("package.json", "runtime:validation:single", "single runtime script wiring");
  ensureContains("package.json", "runtime:validation:group", "group runtime script wiring");
  ensureContains("package.json", "runtime:validation:bundle", "bundle runtime script wiring");
  ensureContains("package.json", "verify:step71-runtime-validation-harness", "step71 verify script wiring");

  ensureContains("scripts/step37-runtime-utils.js", "runtime/shared", "partial migration to shared harness");

  console.log("verify-step-71-runtime-validation-harness:ok", {
    verified: [
      ...sharedFiles,
      "scripts/runtime/run-runtime-validation-bundle.js",
      "scripts/step37-runtime-utils.js",
      "docs/operations/runtime-validation-matrix.md",
      "artifacts/runtime-validation/.gitkeep",
      "package.json"
    ]
  });
}

main();

