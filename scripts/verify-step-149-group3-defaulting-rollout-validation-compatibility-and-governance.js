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
  const resolverFile = "services/api/src/modules/campaigns/campaign-assembly-resolver.ts";
  const dtoFile = "services/api/src/modules/campaigns/dto/create-campaign.dto.ts";
  const apiClientFile = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const policyFile = "services/api/src/modules/campaigns/campaign-launch-policy.ts";
  const createUiFile = "apps/web-console/src/features/admin/campaigns/campaign-create-screen.tsx";
  const detailUiFile = "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx";
  const sandboxFile = "services/api/src/modules/campaign-sandbox/campaign-sandbox.service.ts";
  const docsWorkspace = "docs/operations/campaign-launch-workspace-rollout-and-governance.md";
  const docsChecklist = "docs/operations/campaign-launch-checklist.md";
  const docsSandbox = "docs/operations/sandbox-rollout-validation-governance-and-launch-workspace-integration.md";
  const packageJson = "package.json";

  [
    resolverFile,
    dtoFile,
    apiClientFile,
    policyFile,
    createUiFile,
    detailUiFile,
    sandboxFile,
    docsWorkspace,
    docsChecklist,
    docsSandbox,
    packageJson
  ].forEach(ensureExists);

  // Step 144 grounding: resolver-based assembly + provenance.
  ensureContains(resolverFile, "assemblyProvenance", "resolver provenance envelope");
  ensureContains(resolverFile, "resolvedDefaultsSnapshot", "resolver defaults snapshot");
  ensureContains(resolverFile, "resolvedByPolicyContract", "resolver policy contract trace");

  // Step 145 grounding: business create/update optional IDs + overrides contract.
  ensureContains(dtoFile, "advancedOverrides", "dto advanced override contract");
  ensureContains(dtoFile, "autoBindDefaults", "dto auto-bind toggle");
  ensureContains(apiClientFile, "CampaignAdvancedOverridesInput", "api client advanced overrides type");

  // Step 146 grounding: policy-governed visibility/promotion semantics.
  ensureContains(policyFile, "governanceVisibility", "policy governance visibility metadata");
  ensureContains(policyFile, "defaultOptionalGovernanceCheckKeys", "policy optional governance defaults");

  // Step 147 grounding: business simplified UX + agency explicit assembly preserved.
  ensureContains(createUiFile, "Using defaults", "business simplified create UX");
  ensureContains(createUiFile, "Inspect / Override strategy components (advanced)", "business advanced override path in create UX");
  ensureContains(createUiFile, "{campaignType === \"AGENCY\" ? (", "agency explicit create path");
  ensureContains(detailUiFile, "Strategy component resolution", "business detail defaults inspection UX");
  ensureContains(detailUiFile, "Agency explicit assembly", "agency explicit detail visibility");

  // Step 148 grounding: sandbox/runtime defaults provenance evidence.
  ensureContains(sandboxFile, "buildResolvedDefaultsProvenance", "sandbox defaults provenance helper");
  ensureContains(sandboxFile, "sandbox.runtime.dependency-snapshot-context", "sandbox dependency snapshot artifact");
  ensureContains(sandboxFile, "dependencyPath", "sandbox dependency path evidence");
  ensureContains(sandboxFile, "resolvedDefaultsProvenance", "sandbox resolved-default provenance evidence");

  // Step 149 docs/governance coverage.
  ensureContains(docsWorkspace, "Group 3 defaulting rollout and governance", "workspace governance docs for group3");
  ensureContains(docsChecklist, "Group 3 defaulting validation checks", "checklist coverage for group3");
  ensureContains(docsSandbox, "Group 3 resolved-defaults auditability guidance", "sandbox governance guidance for group3");

  // Script wiring.
  ensureContains(
    packageJson,
    "step149:group3-defaulting-rollout-validation-compatibility-and-governance",
    "step149 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step149-group3-defaulting-rollout-validation-compatibility-and-governance",
    "verify:step149 script wiring"
  );

  console.log("verify-step-149-group3-defaulting-rollout-validation-compatibility-and-governance:ok", {
    verified: [
      resolverFile,
      dtoFile,
      apiClientFile,
      policyFile,
      createUiFile,
      detailUiFile,
      sandboxFile,
      docsWorkspace,
      docsChecklist,
      docsSandbox,
      packageJson
    ]
  });
}

main();

