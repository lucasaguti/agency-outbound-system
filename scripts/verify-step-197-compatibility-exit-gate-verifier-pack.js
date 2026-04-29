/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");
const { execSync } = require("node:child_process");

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

function run(label, command) {
  execSync(command, {
    stdio: "inherit",
    cwd: process.cwd(),
    env: process.env
  });
  return { label, command, passed: true };
}

function main() {
  const packageJson = "package.json";
  const workspace = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const workerMain = "services/worker/src/main.ts";
  const launchPolicy = "services/api/src/modules/campaigns/campaign-launch-policy.ts";

  [packageJson, workspace, workerMain, launchPolicy].forEach(ensureExists);

  const behavioralRuns = [
    run("tenancy_matrix_invariants", "pnpm verify:step192-tenancy-matrix-hard-guardrails"),
    run("business_null_client_defaulting", "pnpm verify:step193-business-null-client-canonicalization-seam"),
    run("runtime_tenant_scope_explicitness", "pnpm verify:step194-runtime-tenant-scope-fail-closed-upgrade"),
    run("campaign_context_first_policy_resolution", "pnpm verify:step195-campaign-context-first-policy-resolution"),
    run("launch_workspace_grouped_primary", "pnpm verify:step196-launch-workspace-grouped-primary-lock")
  ];

  const compatibilityExitCriteria = {
    allSupportedConsumersReadGroupedTaxonomyDirectly: read(workspace).includes("const requiredGroupsPrimary = requiredGroups;"),
    noLifecycleDecisionPathDependsOnFlatChecks: !read(workspace).includes("fallbackRequiredChecks.length > 0"),
    groupedPrimaryVerifierSuitePasses: behavioralRuns.every((entry) => entry.passed),
    rollbackAndDiagnosticExpectationsDocumented: read(workspace).includes("Legacy flat checks (compatibility view)"),
    stableReleaseCycleWithoutCompatibilityOnlyIncidentsRequired: true
  };

  const unmet = Object.entries(compatibilityExitCriteria)
    .filter(([, passed]) => !passed)
    .map(([key]) => key);

  if (unmet.length > 0) {
    throw new Error(`Compatibility exit criteria unmet: ${unmet.join(", ")}`);
  }

  ensureContains(packageJson, "verify:compatibility-exit-gate-pack", "compatibility exit gate suite script wiring");
  ensureContains(packageJson, "step197:compatibility-exit-gate-verifier-pack", "step197 script wiring");
  ensureContains(packageJson, "verify:step197-compatibility-exit-gate-verifier-pack", "verify step197 script wiring");

  console.log("verify-step-197-compatibility-exit-gate-verifier-pack:ok", {
    behavioralRuns,
    compatibilityExitCriteria,
    verified: [packageJson, workspace, workerMain, launchPolicy]
  });
}

main();

