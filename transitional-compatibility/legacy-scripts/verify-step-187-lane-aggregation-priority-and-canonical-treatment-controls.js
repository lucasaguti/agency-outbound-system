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
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const packageJson = "package.json";

  [campaignsService, packageJson].forEach(ensureExists);

  ensureContains(
    campaignsService,
    "CANONICAL_OR_CANDIDATE semantics with candidate-first priority",
    "candidate-first OR-mode aggregation marker"
  );
  ensureContains(campaignsService, "if (candidateLanePassed)", "candidate-first lane priority branch");
  ensureContains(campaignsService, "checks: input.candidateChecks", "candidate lane selected checks for OR-mode pass");
  ensureContains(campaignsService, "selectedLane: \"candidate\"", "candidate selected lane marker");
  ensureContains(
    campaignsService,
    "checks: [...input.canonicalChecks, ...input.candidateChecks]",
    "both-lane transparency fallback when both fail"
  );
  ensureContains(campaignsService, "selectedLane: \"none\"", "dual-failure selected lane marker");

  ensureContains(
    packageJson,
    "step187:lane-aggregation-priority-and-canonical-treatment-controls",
    "step187 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step187-lane-aggregation-priority-and-canonical-treatment-controls",
    "verify step187 script wiring"
  );

  console.log("verify-step-187-lane-aggregation-priority-and-canonical-treatment-controls:ok", {
    verified: [campaignsService, packageJson]
  });
}

main();

