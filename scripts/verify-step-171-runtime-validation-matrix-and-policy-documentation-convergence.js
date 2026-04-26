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
  const runtimeMatrix = "docs/operations/runtime-validation-matrix.md";
  const launchGovernance = "docs/operations/campaign-launch-workspace-rollout-and-governance.md";
  const sandboxGovernance = "docs/operations/sandbox-rollout-validation-governance-and-launch-workspace-integration.md";
  const launchChecklist = "docs/operations/campaign-launch-checklist.md";
  const operatorGuide = "docs/operations/operator-system-operations-guide.md";
  const packageJson = "package.json";

  [runtimeMatrix, launchGovernance, sandboxGovernance, launchChecklist, operatorGuide, packageJson].forEach(ensureExists);

  // Runtime validation matrix convergence entries.
  ensureContains(
    runtimeMatrix,
    "### Step 171 runtime validation matrix / policy documentation convergence trust gates",
    "step171 trust-gate section"
  );
  ensureContains(
    runtimeMatrix,
    "RUNTIME171-GROUPED-001",
    "runtime matrix grouped-readiness convergence row"
  );
  ensureContains(
    runtimeMatrix,
    "RUNTIME171-BOUNDARY-001",
    "runtime matrix sandbox/lifecycle boundary convergence row"
  );
  ensureContains(
    runtimeMatrix,
    "RUNTIME171-MIGRATION-001",
    "runtime matrix migration-exit convergence row"
  );

  // Policy and governance docs convergence markers.
  ensureContains(
    launchGovernance,
    "Grouped required/optional launch-check outputs remain the canonical UI interpretation path.",
    "canonical grouped readiness guidance"
  );
  ensureContains(
    launchGovernance,
    "Legacy flat checks remain compatibility/fallback only.",
    "legacy compatibility-only guidance"
  );
  ensureContains(
    launchGovernance,
    "Compatibility adapters remain in place until all exit criteria are continuously satisfied",
    "migration exit-criteria governance"
  );
  ensureContains(
    sandboxGovernance,
    "Grouped required/optional sections are the primary interpretation path.",
    "sandbox grouped canonical guidance"
  );
  ensureContains(
    sandboxGovernance,
    "Flat check arrays remain compatibility-only for transitional consumers.",
    "sandbox compatibility-only guidance"
  );
  ensureContains(
    sandboxGovernance,
    "no-dispatch advisory rehearsal while deferring launch authority to required/promoted-required lifecycle evaluation",
    "sandbox/lifecycle authority boundary guidance"
  );
  ensureContains(
    launchChecklist,
    "Grouped required/optional API envelope remains primary; legacy flat checks are compatibility-only.",
    "launch checklist grouped-vs-compatibility marker"
  );
  ensureContains(
    operatorGuide,
    "v1.5 interpretation guardrails (required for signoff)",
    "operator guide v1.5 interpretation guardrail section"
  );
  ensureContains(
    operatorGuide,
    "Treat grouped required/optional launch-check output as canonical for launch decisions.",
    "operator grouped canonical guidance"
  );
  ensureContains(
    operatorGuide,
    "Treat sandbox evidence as advisory/no-dispatch rehearsal only; approve/activate authority remains lifecycle launch checks.",
    "operator sandbox/lifecycle boundary guidance"
  );

  // Script wiring.
  ensureContains(
    packageJson,
    "step171:runtime-validation-matrix-and-policy-documentation-convergence",
    "step171 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step171-runtime-validation-matrix-and-policy-documentation-convergence",
    "verify:step171 script wiring"
  );

  console.log("verify-step-171-runtime-validation-matrix-and-policy-documentation-convergence:ok", {
    verified: [runtimeMatrix, launchGovernance, sandboxGovernance, launchChecklist, operatorGuide, packageJson]
  });
}

main();

