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
  const sandboxReviewFile = "apps/web-console/src/features/admin/sandbox/sandbox-session-review-screen.tsx";
  const campaignDetailFile = "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx";
  const launchWorkspaceFile = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const packageJson = "package.json";

  [sandboxReviewFile, campaignDetailFile, launchWorkspaceFile, packageJson].forEach(ensureExists);

  // Sandbox review aligns to required/optional readiness model and keeps advisory boundary explicit.
  ensureContains(sandboxReviewFile, "const requiredGroups = asArray(launchChecksPayload.requiredGroups);", "sandbox required groups extraction");
  ensureContains(sandboxReviewFile, "const optionalGroups = asArray(launchChecksPayload.optionalGroups);", "sandbox optional groups extraction");
  ensureContains(sandboxReviewFile, "Required readiness groups:", "sandbox required readiness group summary label");
  ensureContains(sandboxReviewFile, "Optional readiness groups:", "sandbox optional readiness group summary label");
  ensureContains(
    sandboxReviewFile,
    "Sandbox review uses the same required/optional readiness model as launch workspace and campaign detail, while remaining advisory-only and non-activating.",
    "sandbox consistency + advisory boundary wording"
  );
  ensureContains(
    sandboxReviewFile,
    "This sandbox materialization evidence is advisory and aligned to the launch `lead_readiness` group; live launch authority still depends on lifecycle-gated launch checks.",
    "sandbox materialization advisory boundary wording"
  );

  // Campaign detail remains aligned to required/optional readiness taxonomy semantics.
  ensureContains(campaignDetailFile, "Launch readiness cards (v1.5)", "campaign detail v1.5 readiness heading");
  ensureContains(campaignDetailFile, "Required readiness cards", "campaign detail required readiness section");
  ensureContains(campaignDetailFile, "Optional readiness groups", "campaign detail optional readiness section");
  ensureContains(campaignDetailFile, "PROMOTED REQUIRED", "campaign detail promoted-required labeling");

  // Launch workspace reference remains present for cross-surface model coherence.
  ensureContains(launchWorkspaceFile, "Optional readiness groups ·", "launch workspace optional readiness section");

  ensureContains(
    packageJson,
    "step165:sandbox-review-and-campaign-detail-consistency-with-required-optional-readiness-model",
    "step165 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step165-sandbox-review-and-campaign-detail-consistency-with-required-optional-readiness-model",
    "verify:step165 script wiring"
  );

  console.log("verify-step-165-sandbox-review-and-campaign-detail-consistency-with-required-optional-readiness-model:ok", {
    verified: [sandboxReviewFile, campaignDetailFile, launchWorkspaceFile, packageJson]
  });
}

main();

