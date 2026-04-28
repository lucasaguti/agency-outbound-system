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
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const packageJson = "package.json";

  [campaignsService, packageJson].forEach(ensureExists);

  ensureContains(campaignsService, "candidateSubstrateReady", "candidate substrate pass criteria marker");
  ensureContains(
    campaignsService,
    "canonicalMaterializationDiagnosticCodes",
    "canonical materialization diagnostics-only marker"
  );
  ensureContains(
    campaignsService,
    "candidate_handoff_substrate_not_ready",
    "candidate handoff substrate failure reason code"
  );
  ensureContains(
    campaignsService,
    "canonical_materialization_diagnostic:",
    "canonical materialization diagnostic reason-code prefix"
  );

  ensureNotContains(
    campaignsService,
    "input.candidateItemsCount > 0 && input.materializationComplete && input.materializationReasonCodes.length === 0",
    "legacy canonical-coupled candidate handoff pass condition"
  );

  ensureContains(
    packageJson,
    "step186:candidate-lane-independence-from-canonical-materialization",
    "step186 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step186-candidate-lane-independence-from-canonical-materialization",
    "verify step186 script wiring"
  );

  console.log("verify-step-186-candidate-lane-independence-from-canonical-materialization:ok", {
    verified: [campaignsService, packageJson]
  });
}

main();

