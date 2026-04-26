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
  const operatorGuide = "docs/operations/operator-system-operations-guide.md";
  const checklist = "docs/operations/campaign-launch-checklist.md";
  const launchGovernance = "docs/operations/campaign-launch-workspace-rollout-and-governance.md";
  const sandboxGovernance = "docs/operations/sandbox-rollout-validation-governance-and-launch-workspace-integration.md";
  const packageJson = "package.json";

  [operatorGuide, checklist, launchGovernance, sandboxGovernance, packageJson].forEach(ensureExists);

  // Operator/admin transition-state guidance.
  ensureContains(operatorGuide, "Transition-state rollout playbook (operator/admin)", "operator/admin transition playbook section");
  ensureContains(operatorGuide, "Use required readiness cards as the first triage surface", "required-cards-primary guidance");
  ensureContains(operatorGuide, "legacy flat-check compatibility views only for fallback/debug workflows", "legacy compatibility fallback guidance");
  ensureContains(operatorGuide, "sandbox never substitutes for lifecycle authority", "sandbox non-authority guidance");

  // Checklist guidance alignment.
  ensureContains(
    checklist,
    "Group 7 transition-state operator/admin UX guidance checks (Step 172)",
    "group7 step172 checklist section"
  );
  ensureContains(checklist, "Legacy flat checks are documented as compatibility/fallback/debug context only.", "legacy fallback checklist guidance");
  ensureContains(checklist, "Sandbox findings are documented as advisory/no-dispatch and non-authoritative for approve/activate.", "sandbox authority checklist guidance");

  // Governance playbook alignment.
  ensureContains(launchGovernance, "Operator/admin UX transition playbook (Step 172)", "launch governance step172 section");
  ensureContains(launchGovernance, "required cards first, then policy-promoted optional blockers", "triage-order guidance");
  ensureContains(launchGovernance, "legacy flat checks are fallback/debug-only during rollout", "compatibility-view guidance");
  ensureContains(launchGovernance, "sandbox rehearsal evidence may inform triage", "sandbox interpretation guidance");
  ensureContains(launchGovernance, "BUSINESS flows emphasize simplified/default-oriented UX", "business-vs-agency guidance");

  // Existing sandbox governance dual-output/advisory boundary remains in place.
  ensureContains(sandboxGovernance, "Grouped required/optional sections are the primary interpretation path.", "sandbox grouped-primary guidance");
  ensureContains(sandboxGovernance, "Flat check arrays remain compatibility-only for transitional consumers.", "sandbox compatibility-only guidance");

  // Script wiring.
  ensureContains(
    packageJson,
    "step172:operator-admin-ux-guidance-and-rollout-playbook-for-transition-state",
    "step172 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step172-operator-admin-ux-guidance-and-rollout-playbook-for-transition-state",
    "verify:step172 script wiring"
  );

  console.log("verify-step-172-operator-admin-ux-guidance-and-rollout-playbook-for-transition-state:ok", {
    verified: [operatorGuide, checklist, launchGovernance, sandboxGovernance, packageJson]
  });
}

main();

