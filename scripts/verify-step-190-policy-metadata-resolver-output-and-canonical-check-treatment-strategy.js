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
  const policyFile = "services/api/src/modules/campaigns/campaign-launch-policy.ts";
  const serviceFile = "services/api/src/modules/campaigns/campaigns.service.ts";
  const apiTypesFile = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const packageJson = "package.json";

  [policyFile, serviceFile, apiTypesFile, packageJson].forEach(ensureExists);

  ensureContains(policyFile, "export type LeadReadinessPriority = \"candidate_first\" | \"canonical_first\";", "lead readiness priority type");
  ensureContains(
    policyFile,
    "export type CanonicalCheckTreatmentWhenCandidateSelected = \"optionalize\" | \"hide_from_required\";",
    "canonical treatment strategy type"
  );
  ensureContains(policyFile, "leadReadinessPriority:", "policy contract metadata leadReadinessPriority");
  ensureContains(
    policyFile,
    "canonicalCheckTreatmentWhenCandidateSelected:",
    "policy contract metadata canonical treatment"
  );
  ensureContains(serviceFile, "const leadReadinessPriority: LeadReadinessPriority = policyResolution.leadReadinessPriority;", "resolver-derived lead priority in launch checks response");
  ensureContains(
    serviceFile,
    "const canonicalCheckTreatmentWhenCandidateSelected: CanonicalCheckTreatmentWhenCandidateSelected =",
    "resolver-derived canonical treatment in launch checks response"
  );
  ensureContains(
    serviceFile,
    "canonicalCheckTreatmentWhenCandidateSelected === \"hide_from_required\"",
    "hide_from_required strategy enforcement"
  );
  ensureContains(serviceFile, "const hideCanonicalFromRequired =", "required grouping strategy flag");

  ensureContains(apiTypesFile, "leadReadinessPriority?: \"candidate_first\" | \"canonical_first\";", "frontend lead readiness priority contract");
  ensureContains(
    apiTypesFile,
    "canonicalCheckTreatmentWhenCandidateSelected?: \"optionalize\" | \"hide_from_required\";",
    "frontend canonical treatment contract"
  );

  ensureContains(
    packageJson,
    "step190:policy-metadata-resolver-output-and-canonical-check-treatment-strategy",
    "step190 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step190-policy-metadata-resolver-output-and-canonical-check-treatment-strategy",
    "verify step190 script wiring"
  );

  console.log("verify-step-190-policy-metadata-resolver-output-and-canonical-check-treatment-strategy:ok", {
    verified: [policyFile, serviceFile, apiTypesFile, packageJson]
  });
}

main();

