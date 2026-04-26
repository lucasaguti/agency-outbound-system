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
  const sandboxFile = "services/api/src/modules/campaign-sandbox/campaign-sandbox.service.ts";
  const packageJson = "package.json";

  [sandboxFile, packageJson].forEach(ensureExists);

  ensureContains(sandboxFile, "buildResolvedDefaultsProvenance", "resolved defaults provenance helper");
  ensureContains(sandboxFile, "resolvedDefaultsProvenance", "resolved defaults provenance in snapshot/debug payloads");
  ensureContains(sandboxFile, "artifactType: \"sandbox.runtime.dependency-snapshot-context\"", "dependency snapshot artifact");
  ensureContains(sandboxFile, "dependencyPath", "resolved dependency path in evidence");
  ensureContains(sandboxFile, "assemblySource", "defaults source classification in provenance");
  ensureContains(sandboxFile, "resolvedByPolicyContract", "policy contract trace in provenance");
  ensureContains(sandboxFile, "defaultAnchorClientId", "default source anchor trace");
  ensureContains(sandboxFile, "resolvedDefaultsSnapshot", "resolved defaults snapshot trace");

  ensureContains(
    packageJson,
    "step148:sandbox-runtime-auditability-and-resolved-defaults-evidence-alignment",
    "step148 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step148-sandbox-runtime-auditability-and-resolved-defaults-evidence-alignment",
    "verify:step148 script wiring"
  );

  console.log("verify-step-148-sandbox-runtime-auditability-and-resolved-defaults-evidence-alignment:ok", {
    verified: [sandboxFile, packageJson]
  });
}

main();

