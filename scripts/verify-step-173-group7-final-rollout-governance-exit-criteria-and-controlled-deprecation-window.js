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
  const launchGovernance = "docs/operations/campaign-launch-workspace-rollout-and-governance.md";
  const checklist = "docs/operations/campaign-launch-checklist.md";
  const runtimeMatrix = "docs/operations/runtime-validation-matrix.md";
  const packageJson = "package.json";

  const step168Verifier = "scripts/verify-step-168-dual-output-migration-bridge-stabilization-for-launch-checks.js";
  const step169Verifier = "scripts/verify-step-169-compatibility-adapter-exit-criteria-and-legacy-fallback-deprecation-path.js";
  const step170Verifier = "scripts/verify-step-170-regression-guards-and-verifier-suite-consolidation-for-v15-rollout.js";
  const step171Verifier = "scripts/verify-step-171-runtime-validation-matrix-and-policy-documentation-convergence.js";
  const step172Verifier = "scripts/verify-step-172-operator-admin-ux-guidance-and-rollout-playbook-for-transition-state.js";

  [
    launchGovernance,
    checklist,
    runtimeMatrix,
    packageJson,
    step168Verifier,
    step169Verifier,
    step170Verifier,
    step171Verifier,
    step172Verifier
  ].forEach(ensureExists);

  // Final rollout governance package markers.
  ensureContains(
    launchGovernance,
    "Group 7 final rollout governance, exit criteria, and controlled deprecation window (Step 173)",
    "step173 final governance section"
  );
  ensureContains(
    launchGovernance,
    "Compatibility window operating contract",
    "compatibility-window contract section"
  );
  ensureContains(
    launchGovernance,
    "Exit criteria for legacy flat-check deprecation eligibility",
    "legacy deprecation exit-criteria section"
  );
  ensureContains(
    launchGovernance,
    "Rollback/pause trigger:",
    "controlled deprecation rollback trigger guidance"
  );

  // Checklist final convergence markers.
  ensureContains(
    checklist,
    "Group 7 final rollout governance and controlled deprecation checks (Step 173)",
    "step173 checklist section"
  );
  ensureContains(
    checklist,
    "Step 168-173 verifier scripts and package wiring are present and runnable.",
    "step168-173 verifier-chain checklist guidance"
  );

  // Runtime matrix retains Group 7 convergence trust gate references.
  ensureContains(runtimeMatrix, "RUNTIME171-GROUPED-001", "runtime matrix grouped-readiness convergence row");
  ensureContains(runtimeMatrix, "RUNTIME171-MIGRATION-001", "runtime matrix migration convergence row");

  // Step 173 script + grouped chain wiring.
  ensureContains(
    packageJson,
    "step173:group7-final-rollout-governance-exit-criteria-and-controlled-deprecation-window",
    "step173 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step173-group7-final-rollout-governance-exit-criteria-and-controlled-deprecation-window",
    "verify:step173 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:group7-final-rollout-governance-suite",
    "group7 final rollout suite script"
  );
  ensureContains(packageJson, "verify:step168-dual-output-migration-bridge-stabilization-for-launch-checks", "suite includes step168 verifier");
  ensureContains(packageJson, "verify:step169-compatibility-adapter-exit-criteria-and-legacy-fallback-deprecation-path", "suite includes step169 verifier");
  ensureContains(packageJson, "verify:step170-regression-guards-and-verifier-suite-consolidation-for-v15-rollout", "suite includes step170 verifier");
  ensureContains(packageJson, "verify:step171-runtime-validation-matrix-and-policy-documentation-convergence", "suite includes step171 verifier");
  ensureContains(packageJson, "verify:step172-operator-admin-ux-guidance-and-rollout-playbook-for-transition-state", "suite includes step172 verifier");
  ensureContains(packageJson, "verify:step173-group7-final-rollout-governance-exit-criteria-and-controlled-deprecation-window", "suite includes step173 verifier");

  console.log("verify-step-173-group7-final-rollout-governance-exit-criteria-and-controlled-deprecation-window:ok", {
    verified: [
      launchGovernance,
      checklist,
      runtimeMatrix,
      packageJson,
      step168Verifier,
      step169Verifier,
      step170Verifier,
      step171Verifier,
      step172Verifier
    ]
  });
}

main();

