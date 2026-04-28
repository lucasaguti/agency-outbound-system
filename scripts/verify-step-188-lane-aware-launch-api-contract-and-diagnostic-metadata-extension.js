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
  const campaignsApi = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const packageJson = "package.json";

  [campaignsService, campaignsApi, packageJson].forEach(ensureExists);

  ensureContains(campaignsService, "leadReadinessPriority", "backend lane-aware priority metadata");
  ensureContains(
    campaignsService,
    "canonicalCheckTreatmentWhenCandidateSelected",
    "backend canonical treatment metadata"
  );
  ensureContains(campaignsService, "leadReadinessDiagnostics", "backend diagnostics metadata envelope");
  ensureContains(
    campaignsService,
    "canonicalFailuresWhenCandidateSelected",
    "backend canonical diagnostic evidence list"
  );
  const backendText = read(campaignsService);
  if (!backendText.includes("secondary_diagnostics_only") && !backendText.includes("hide_from_required")) {
    throw new Error(
      `Expected backend canonical treatment secondary diagnostics mode (legacy or policy-driven) in ${campaignsService}`
    );
  }

  ensureContains(campaignsApi, "leadReadinessPriority", "frontend lane priority contract");
  ensureContains(
    campaignsApi,
    "canonicalCheckTreatmentWhenCandidateSelected",
    "frontend canonical treatment contract"
  );
  ensureContains(campaignsApi, "leadReadinessDiagnostics", "frontend diagnostics contract");
  ensureContains(
    campaignsApi,
    "canonicalFailuresWhenCandidateSelected",
    "frontend canonical diagnostic evidence list"
  );

  ensureContains(
    packageJson,
    "step188:lane-aware-launch-api-contract-and-diagnostic-metadata-extension",
    "step188 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step188-lane-aware-launch-api-contract-and-diagnostic-metadata-extension",
    "verify step188 script wiring"
  );

  console.log("verify-step-188-lane-aware-launch-api-contract-and-diagnostic-metadata-extension:ok", {
    verified: [campaignsService, campaignsApi, packageJson]
  });
}

main();

