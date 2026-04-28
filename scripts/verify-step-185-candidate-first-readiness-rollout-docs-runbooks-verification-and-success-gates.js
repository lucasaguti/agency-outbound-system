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
  const launchChecklist = "docs/operations/campaign-launch-checklist.md";
  const workspaceGovernance = "docs/operations/campaign-launch-workspace-rollout-and-governance.md";
  const runtimeMatrix = "docs/operations/runtime-validation-matrix.md";
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const launchPolicy = "services/api/src/modules/campaigns/campaign-launch-policy.ts";
  const sequenceEnrollmentsService = "services/api/src/modules/sequence-enrollments/sequence-enrollments.service.ts";
  const packageJson = "package.json";

  [
    launchChecklist,
    workspaceGovernance,
    runtimeMatrix,
    campaignsService,
    launchPolicy,
    sequenceEnrollmentsService,
    packageJson
  ].forEach(ensureExists);

  ensureContains(launchChecklist, "CANONICAL_ONLY", "canonical-only rollout guidance");
  ensureContains(launchChecklist, "CANDIDATE_ONLY", "candidate-only rollout guidance");
  ensureContains(launchChecklist, "CANONICAL_OR_CANDIDATE", "or-mode rollout guidance");
  ensureContains(launchChecklist, "downstream_execution_continuity_ready", "downstream continuity checklist guidance");
  ensureContains(launchChecklist, "GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH", "agency candidate-first contract guidance");
  ensureContains(launchChecklist, "Phase 3 (AGENCY governed rollout)", "phase success/exit guidance");

  ensureContains(workspaceGovernance, "Candidate-first readiness rollout governance", "workspace candidate-first governance section");
  ensureContains(workspaceGovernance, "invariant safety checks remain required", "invariant-safety runbook guidance");
  ensureContains(workspaceGovernance, "GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH", "agency rollout variant guidance");
  ensureContains(workspaceGovernance, "immutable lifecycle evidence", "agency lifecycle audit guidance");

  ensureContains(runtimeMatrix, "Step 185 candidate-first readiness rollout docs / runbooks / verification / success-gates trust gates", "runtime matrix step185 trust gate");

  ensureContains(campaignsService, "aggregateLeadReadinessChecksForLaneMode", "lane mode evaluator presence");
  ensureContains(campaignsService, "downstream_execution_continuity_ready", "downstream continuity check presence");
  ensureContains(campaignsService, "lifecycleAudit", "lifecycle audit evidence markers");

  ensureContains(launchPolicy, "GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH", "agency candidate-first contract presence");
  ensureContains(launchPolicy, "promotedOptionalCheckKeys", "promoted-required semantics marker");

  ensureContains(sequenceEnrollmentsService, "Campaign launch checks no longer satisfy required gate semantics for enrollment", "enrollment continuity enforcement marker");

  ensureContains(packageJson, "step185:candidate-first-readiness-rollout-docs-runbooks-verification-and-success-gates", "step185 script wiring");
  ensureContains(packageJson, "verify:step185-candidate-first-readiness-rollout-docs-runbooks-verification-and-success-gates", "verify step185 script wiring");

  console.log("verify-step-185-candidate-first-readiness-rollout-docs-runbooks-verification-and-success-gates:ok", {
    verified: [
      launchChecklist,
      workspaceGovernance,
      runtimeMatrix,
      campaignsService,
      launchPolicy,
      sequenceEnrollmentsService,
      packageJson
    ]
  });
}

main();

