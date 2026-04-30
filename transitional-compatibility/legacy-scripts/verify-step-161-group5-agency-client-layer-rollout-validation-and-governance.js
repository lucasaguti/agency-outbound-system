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
  const policyFile = "services/api/src/modules/campaigns/campaign-tenancy-policy.ts";
  const reportsServiceFile = "services/api/src/modules/reports/reports.service.ts";
  const routeAccessFile = "apps/web-console/src/lib/auth/route-access.ts";
  const middlewareFile = "apps/web-console/src/middleware.ts";
  const clientsListFile = "apps/web-console/src/features/admin/clients/clients-list-screen.tsx";
  const campaignsListFile = "apps/web-console/src/features/admin/campaigns/campaigns-list-screen.tsx";
  const apiAuthTypesFile = "services/api/src/modules/auth/auth.types.ts";
  const webAuthTypesFile = "apps/web-console/src/lib/auth/types.ts";
  const docsWorkspace = "docs/operations/campaign-launch-workspace-rollout-and-governance.md";
  const docsChecklist = "docs/operations/campaign-launch-checklist.md";
  const packageJson = "package.json";

  [
    policyFile,
    reportsServiceFile,
    routeAccessFile,
    middlewareFile,
    clientsListFile,
    campaignsListFile,
    apiAuthTypesFile,
    webAuthTypesFile,
    docsWorkspace,
    docsChecklist,
    packageJson
  ].forEach(ensureExists);

  // Step 156 boundaries.
  ensureContains(policyFile, "export function evaluateClientLayerAvailability", "client-layer policy evaluator");
  ensureContains(policyFile, "export function assertAgencyOnlyClientLayerAccess", "agency-only client-layer policy assert");
  ensureContains(policyFile, "business_account_has_no_client_layer_v15", "business exclusion reason code");

  // Step 157 reporting guardrails.
  ensureContains(reportsServiceFile, "private assertClientLayerReportsAccess", "reports guard helper");
  ensureContains(reportsServiceFile, "assertAgencyOnlyClientLayerAccess({", "reports agency-only policy enforcement");
  ensureContains(reportsServiceFile, "campaignType: campaign.campaignType ?? undefined", "campaign-type-aware reporting guardrail");

  // Step 158 portal retention + business gating.
  ensureContains(routeAccessFile, "export function isClientPortalAllowed", "route-access portal retention helper");
  ensureContains(routeAccessFile, "Client portal is agency-only in v1.5", "business deny reason wording");
  ensureContains(middlewareFile, "function isClientPortalAllowedFromPayload", "middleware portal gate helper");
  ensureContains(middlewareFile, "ownershipAccountType === \"BUSINESS\"", "middleware business block");

  // Step 159 admin client-surface cleanup for business lanes.
  ensureContains(clientsListFile, "Client records remain available for agency workflows only", "agency-only notice on clients surface");
  ensureContains(clientsListFile, "!isBusinessOwnership ? <Link href=\"/admin/clients/new\">New client</Link> : null", "business-gated new client action");
  ensureContains(campaignsListFile, "clientScope:not_applicable_for_business", "business lane client-scope marker");

  // Step 160 no-full-client-product boundary notes.
  ensureContains(apiAuthTypesFile, "v1.5 product boundary note", "api auth transition marker");
  ensureContains(apiAuthTypesFile, "not expanded as a full third primary product track", "api auth no-full-client-product wording");
  ensureContains(webAuthTypesFile, "v1.5 transition note", "web auth transition marker");
  ensureContains(routeAccessFile, "export function isFullClientAccountProductEnabled()", "explicit no-full-client-product helper");
  ensureContains(routeAccessFile, "return false;", "disabled full-client-product flag");

  // Group 5 docs and governance coverage.
  ensureContains(docsWorkspace, "Group 5 agency client-layer rollout, validation, and governance (Steps 156-161)", "group5 rollout section");
  ensureContains(docsWorkspace, "Business vs agency boundary examples", "group5 boundary examples");
  ensureContains(docsWorkspace, "Transition notes for retained client principal/session paths", "group5 transition notes");
  ensureContains(docsChecklist, "Group 5 agency client-layer validation checks (Steps 156-161)", "group5 checklist section");
  ensureContains(docsChecklist, "no full client-account product type parity track", "group5 product-boundary checklist wording");

  // Script wiring coverage for Group 5 set.
  [
    "step156:agency-only-client-layer-policy-boundaries-and-tenancy-enforcement",
    "step157:reports-and-weekly-summary-contract-guardrails-for-agency-campaigns-only",
    "step158:client-portal-retention-for-agency-contexts-and-business-context-ui-gating",
    "step159:admin-client-surfaces-filters-and-dependency-cleanup-for-v15-business-lanes",
    "step160:no-full-client-account-product-type-guardrails-and-transition-notes",
    "step161:group5-agency-client-layer-rollout-validation-and-governance",
    "verify:step156-agency-only-client-layer-policy-boundaries-and-tenancy-enforcement",
    "verify:step157-reports-and-weekly-summary-contract-guardrails-for-agency-campaigns-only",
    "verify:step158-client-portal-retention-for-agency-contexts-and-business-context-ui-gating",
    "verify:step159-admin-client-surfaces-filters-and-dependency-cleanup-for-v15-business-lanes",
    "verify:step160-no-full-client-account-product-type-guardrails-and-transition-notes",
    "verify:step161-group5-agency-client-layer-rollout-validation-and-governance"
  ].forEach((needle) => ensureContains(packageJson, needle, `script wiring: ${needle}`));

  console.log("verify-step-161-group5-agency-client-layer-rollout-validation-and-governance:ok", {
    verified: [
      policyFile,
      reportsServiceFile,
      routeAccessFile,
      middlewareFile,
      clientsListFile,
      campaignsListFile,
      apiAuthTypesFile,
      webAuthTypesFile,
      docsWorkspace,
      docsChecklist,
      packageJson
    ]
  });
}

main();

