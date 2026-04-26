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
  const packageJson = "package.json";
  const checklistDoc = "docs/operations/campaign-launch-checklist.md";
  const rolloutDoc = "docs/operations/campaign-launch-workspace-rollout-and-governance.md";

  const prerequisiteVerifiers = [
    "scripts/verify-step-137-group1-adjacent-module-remediation-backfill-and-foundation-validation.js",
    "scripts/verify-step-143-group2-docs-sandbox-alignment-and-policy-taxonomy-validation.js",
    "scripts/verify-step-149-group3-defaulting-rollout-validation-compatibility-and-governance.js",
    "scripts/verify-step-155-group4-launch-workspace-ux-rollout-validation-and-governance.js",
    "scripts/verify-step-161-group5-agency-client-layer-rollout-validation-and-governance.js",
    "scripts/verify-step-167-group6-sandbox-and-materialization-alignment-rollout-governance-and-validation.js",
    "scripts/verify-step-168-dual-output-migration-bridge-stabilization-for-launch-checks.js",
    "scripts/verify-step-169-compatibility-adapter-exit-criteria-and-legacy-fallback-deprecation-path.js"
  ];

  [packageJson, checklistDoc, rolloutDoc, ...prerequisiteVerifiers].forEach(ensureExists);

  // Consolidated Group 7 verifier chain script exists and preserves prerequisite verifiers.
  ensureContains(packageJson, "verify:group7-v15-rollout-regression-suite", "group7 consolidated regression-suite script");
  ensureContains(packageJson, "verify:step137-group1-adjacent-module-remediation-backfill-and-foundation-validation", "group1 verifier in consolidated chain");
  ensureContains(packageJson, "verify:step143-group2-docs-sandbox-alignment-and-policy-taxonomy-validation", "group2 verifier in consolidated chain");
  ensureContains(packageJson, "verify:step149-group3-defaulting-rollout-validation-compatibility-and-governance", "group3 verifier in consolidated chain");
  ensureContains(packageJson, "verify:step155-group4-launch-workspace-ux-rollout-validation-and-governance", "group4 verifier in consolidated chain");
  ensureContains(packageJson, "verify:step161-group5-agency-client-layer-rollout-validation-and-governance", "group5 verifier in consolidated chain");
  ensureContains(packageJson, "verify:step167-group6-sandbox-and-materialization-alignment-rollout-governance-and-validation", "group6 verifier in consolidated chain");
  ensureContains(packageJson, "verify:step168-dual-output-migration-bridge-stabilization-for-launch-checks", "group7 step168 verifier in consolidated chain");
  ensureContains(packageJson, "verify:step169-compatibility-adapter-exit-criteria-and-legacy-fallback-deprecation-path", "group7 step169 verifier in consolidated chain");

  // Step 170 script wiring.
  ensureContains(
    packageJson,
    "step170:regression-guards-and-verifier-suite-consolidation-for-v15-rollout",
    "step170 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step170-regression-guards-and-verifier-suite-consolidation-for-v15-rollout",
    "verify:step170 script wiring"
  );

  // Docs keep consolidation and prerequisite-not-replacement framing explicit.
  ensureContains(
    checklistDoc,
    "Group 7 consolidation validation checks (Steps 168-170)",
    "group7 consolidation checklist section"
  );
  ensureContains(checklistDoc, "Prior group verifiers remain prerequisites (not replaced) in rollout governance.", "checklist prerequisite-not-replaced marker");
  ensureContains(rolloutDoc, "Group 7 compatibility-adapter exit criteria and legacy fallback deprecation path (Steps 168-169)", "group7 governance section baseline");

  console.log("verify-step-170-regression-guards-and-verifier-suite-consolidation-for-v15-rollout:ok", {
    verified: [packageJson, checklistDoc, rolloutDoc, ...prerequisiteVerifiers]
  });
}

main();

