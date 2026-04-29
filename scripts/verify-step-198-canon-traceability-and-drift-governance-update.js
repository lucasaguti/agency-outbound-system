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
  const canon = "desired-state-canon-v1_5.md";
  const checklist = "docs/operations/campaign-launch-checklist.md";
  const workspaceGovernance = "docs/operations/campaign-launch-workspace-rollout-and-governance.md";
  const runtimeMatrix = "docs/operations/runtime-validation-matrix.md";
  const packageJson = "package.json";

  [canon, checklist, workspaceGovernance, runtimeMatrix, packageJson].forEach(ensureExists);

  ensureContains(canon, "top-level desired-state source of truth", "canon desired-state source-of-truth marker");

  ensureContains(checklist, "Canon traceability and drift governance (Step 198)", "checklist step 198 governance section");
  ensureContains(checklist, "desired-state-canon-v1_5.md", "checklist canon reference");
  ensureContains(checklist, "transitional compatibility", "checklist transitional compatibility labeling");
  ensureContains(checklist, "known drift", "checklist drift labeling");
  ensureContains(checklist, "Silent expansion of fallback behavior is prohibited", "checklist fallback expansion prohibition");

  ensureContains(
    workspaceGovernance,
    "Canon traceability and drift governance (Step 198)",
    "workspace governance step 198 section"
  );
  ensureContains(workspaceGovernance, "desired-state-canon-v1_5.md", "workspace governance canon reference");
  ensureContains(workspaceGovernance, "transitional compatibility", "workspace governance transitional compatibility labeling");
  ensureContains(workspaceGovernance, "known drift", "workspace governance drift labeling");
  ensureContains(workspaceGovernance, "Fallback scope must not expand silently", "workspace governance fallback expansion prohibition");

  ensureContains(runtimeMatrix, "Canon traceability and drift governance (Step 198)", "runtime matrix step 198 section");
  ensureContains(runtimeMatrix, "desired-state compliant", "runtime matrix status label desired-state compliant");
  ensureContains(runtimeMatrix, "transitional compatibility", "runtime matrix status label transitional compatibility");
  ensureContains(runtimeMatrix, "known drift", "runtime matrix status label known drift");
  ensureContains(runtimeMatrix, "pnpm step198:canon-traceability-and-drift-governance-update", "runtime matrix step198 command");
  ensureContains(runtimeMatrix, "silent fallback expansion", "runtime matrix fallback expansion prohibition");

  ensureContains(packageJson, "step198:canon-traceability-and-drift-governance-update", "step198 script wiring");
  ensureContains(
    packageJson,
    "verify:step198-canon-traceability-and-drift-governance-update",
    "verify step198 script wiring"
  );

  console.log("verify-step-198-canon-traceability-and-drift-governance-update:ok", {
    verified: [canon, checklist, workspaceGovernance, runtimeMatrix, packageJson]
  });
}

main();

