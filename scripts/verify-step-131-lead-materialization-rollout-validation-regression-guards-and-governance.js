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

function ensureAppearsBefore(file, earlierNeedle, laterNeedle, label) {
  const text = read(file);
  const earlier = text.indexOf(earlierNeedle);
  const later = text.indexOf(laterNeedle);
  if (earlier === -1 || later === -1 || earlier >= later) {
    throw new Error(`Expected order for ${label} in ${file}`);
  }
}

function main() {
  const governanceDoc = "docs/operations/sandbox-rollout-validation-governance-and-launch-workspace-integration.md";
  const runtimeMatrixDoc = "docs/operations/runtime-validation-matrix.md";
  const sandboxService = "services/api/src/modules/campaign-sandbox/campaign-sandbox.service.ts";
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const launchWorkspace = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const sandboxReview = "apps/web-console/src/features/admin/sandbox/sandbox-session-review-screen.tsx";
  const packageJson = "package.json";

  [
    governanceDoc,
    runtimeMatrixDoc,
    sandboxService,
    campaignsService,
    launchWorkspace,
    sandboxReview,
    packageJson
  ].forEach(ensureExists);

  // Governance doc assertions
  ensureContains(governanceDoc, "Step 131 lead materialization governance boundaries", "step131 governance section");
  ensureContains(governanceDoc, "What lead materialization is allowed to do", "allowed-behavior section");
  ensureContains(governanceDoc, "What lead materialization is not allowed to do", "disallowed-behavior section");
  ensureContains(governanceDoc, "Sandbox vs live behavioral split", "sandbox-vs-live section");
  ensureContains(governanceDoc, "canonical contact substrate requirement", "canonical substrate requirement");
  ensureContains(governanceDoc, "Required operator actions when materialization is blocked", "blocked-operator actions section");

  // Runtime validation matrix assertions
  ensureContains(
    runtimeMatrixDoc,
    "### Step 131 lead materialization rollout / validation / regression guards / governance trust gates",
    "step131 trust-gate section"
  );
  ensureContains(
    runtimeMatrixDoc,
    "RUNTIME131-LEAD-MAT-001",
    "step131 trust-gate matrix row"
  );
  ensureContains(
    runtimeMatrixDoc,
    "pnpm step131:lead-materialization-rollout-validation-regression-guards-and-governance",
    "step131 execution command in matrix"
  );

  // Regression guard assertions: sandbox materialization before hard stop + advisory no-dispatch
  ensureContains(sandboxService, "materializeForExecution({", "sandbox materialization invocation");
  ensureContains(sandboxService, "if (prepared.length === 0)", "sandbox no-contact hard stop");
  ensureAppearsBefore(
    sandboxService,
    "materializeForExecution({",
    "if (prepared.length === 0)",
    "materialization invoked before no-contact hard stop"
  );
  ensureContains(sandboxService, "SANDBOX_DISPATCH_MODE_NO_DISPATCH", "sandbox no-dispatch invariant");
  ensureContains(sandboxService, "sandbox.runtime.lead-materialization-summary", "sandbox materialization summary artifact");
  ensureContains(sandboxService, "campaign_sandbox_lead_materialization_evaluated", "sandbox materialization evaluated event");

  // Regression guard assertions: live launch policy and readiness keys
  [
    "contacts_available_via_allowed_source",
    "lead_provenance_complete",
    "lead_sendability_threshold_met",
    "lead_quality_threshold_met",
    "lead_suppression_duplicate_checks_passed",
    "lead_materialization_complete"
  ].forEach((key) => {
    ensureContains(campaignsService, `key: \"${key}\"`, `live readiness key ${key}`);
  });
  ensureContains(campaignsService, "blockingReasonCodes: this.extractBlockingReasonCodes(launchChecks.checks)", "live lifecycle blocking reason propagation");

  // UI wiring assertions remain present
  ensureContains(launchWorkspace, "Lead source readiness", "launch workspace lead-source readiness panel");
  ensureContains(launchWorkspace, "Materialize leads now", "launch workspace materialize action");
  ensureContains(sandboxReview, "Lead set origin and materialization evidence", "sandbox review evidence panel");

  // Script wiring assertions
  ensureContains(
    packageJson,
    "step131:lead-materialization-rollout-validation-regression-guards-and-governance",
    "step131 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step131-lead-materialization-rollout-validation-regression-guards-and-governance",
    "verify:step131 script wiring"
  );

  console.log("verify-step-131-lead-materialization-rollout-validation-regression-guards-and-governance:ok", {
    verified: [
      governanceDoc,
      runtimeMatrixDoc,
      sandboxService,
      campaignsService,
      launchWorkspace,
      sandboxReview,
      packageJson
    ]
  });
}

main();

