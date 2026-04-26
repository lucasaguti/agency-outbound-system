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
  const reportsServiceFile = "services/api/src/modules/reports/reports.service.ts";
  const policyFile = "services/api/src/modules/campaigns/campaign-tenancy-policy.ts";
  const reportsControllerFile = "services/api/src/modules/reports/reports.controller.ts";
  const packageJson = "package.json";

  [reportsServiceFile, policyFile, reportsControllerFile, packageJson].forEach(ensureExists);

  ensureContains(reportsServiceFile, "import { assertAgencyOnlyClientLayerAccess }", "reports service policy-helper import");
  ensureContains(reportsServiceFile, "private assertClientLayerReportsAccess", "reports service guard helper");
  ensureContains(reportsServiceFile, "assertAgencyOnlyClientLayerAccess({", "reports guard call into tenancy policy");
  ensureContains(reportsServiceFile, "this.assertClientLayerReportsAccess({ context, clientId: requestedClientId });", "listReports guardrail");
  ensureContains(reportsServiceFile, "this.assertClientLayerReportsAccess({ context, clientId: report.clientId });", "getReport guardrail");
  ensureContains(reportsServiceFile, "this.assertClientLayerReportsAccess({ context, clientId });", "generateWeeklyReport guardrail");
  ensureContains(reportsServiceFile, "this.assertClientLayerReportsAccess({ context, clientId });", "getClientOverview guardrail");
  ensureContains(reportsServiceFile, "campaignType: campaign.campaignType ?? undefined", "campaign-type-aware handoff reporting guardrail");

  ensureContains(policyFile, "assertAgencyOnlyClientLayerAccess", "policy helper availability");
  ensureContains(policyFile, "business_account_has_no_client_layer_v15", "business-context client-layer block reason");

  ensureContains(reportsControllerFile, "@Controller(\"reports\")", "reports routes still exposed");
  ensureContains(reportsControllerFile, "generateWeeklyReport", "weekly summary route still intact for agency path");

  ensureContains(
    packageJson,
    "step157:reports-and-weekly-summary-contract-guardrails-for-agency-campaigns-only",
    "step157 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step157-reports-and-weekly-summary-contract-guardrails-for-agency-campaigns-only",
    "verify:step157 script wiring"
  );

  console.log("verify-step-157-reports-and-weekly-summary-contract-guardrails-for-agency-campaigns-only:ok", {
    verified: [reportsServiceFile, policyFile, reportsControllerFile, packageJson]
  });
}

main();

