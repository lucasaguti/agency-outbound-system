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
  const docFile = "docs/operations/sandbox-rollout-validation-governance-and-launch-workspace-integration.md";
  const packageJson = "package.json";
  const step122Verifier = "scripts/verify-step-122-campaign-sandbox-session-model-snapshot-isolation-and-data-boundaries.js";
  const step123Verifier = "scripts/verify-step-123-sandbox-execution-clock-lead-source-modes-and-runtime-input-preparation.js";
  const step124Verifier = "scripts/verify-step-124-sandbox-no-dispatch-runtime-execution-event-trace-and-system-logging-parity.js";
  const step125Verifier = "scripts/verify-step-125-sandbox-review-workspace-lead-copy-trace-and-signoff-ux.js";

  const sessionModelFile = "services/api/src/modules/campaign-sandbox/campaign-sandbox.service.ts";
  const reviewRouteFile = "apps/web-console/src/app/(protected)/admin/campaigns/sandbox/[sessionId]/page.tsx";

  [
    docFile,
    packageJson,
    step122Verifier,
    step123Verifier,
    step124Verifier,
    step125Verifier,
    sessionModelFile,
    reviewRouteFile
  ].forEach(ensureExists);

  ensureContains(docFile, "safe rehearsal", "sandbox safe-rehearsal framing");
  ensureContains(docFile, "session (not a campaign mode)", "session-not-mode governance statement");
  ensureContains(docFile, "No-dispatch runtime guarantee", "no-dispatch governance section");
  ensureContains(docFile, "Execution clock modes and lead-source modes", "clock and lead source contract section");
  ensureContains(docFile, "Launch workspace integration guidance", "launch workspace integration section");
  ensureContains(docFile, "Run Real Launch Checks", "live launch-check authority reinforcement");
  ensureContains(docFile, "Production default: **30 days**", "production retention TTL");
  ensureContains(docFile, "Non-production default: **14 days**", "non-production retention TTL");
  ensureContains(docFile, "```mermaid", "mermaid workflow inclusion");

  ensureContains(sessionModelFile, "buildClockEvidence", "step123 clock evidence contract remains present");
  ensureContains(sessionModelFile, "buildLiveEquivalentTimingEvidence", "step123 timing evidence contract remains present");
  ensureContains(sessionModelFile, "sandbox.launch-checks.failed-summary", "step124 failed launch-check summary artifact");
  ensureContains(reviewRouteFile, "SandboxSessionReviewScreen", "step125 review workspace route presence");

  ensureContains(
    packageJson,
    "step126:sandbox-rollout-validation-governance-and-launch-workspace-integration",
    "step126 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step126-sandbox-rollout-validation-governance-and-launch-workspace-integration",
    "verify:step126 script wiring"
  );

  console.log("verify-step-126-sandbox-rollout-validation-governance-and-launch-workspace-integration:ok", {
    verified: [docFile, packageJson, step122Verifier, step123Verifier, step124Verifier, step125Verifier]
  });
}

main();

