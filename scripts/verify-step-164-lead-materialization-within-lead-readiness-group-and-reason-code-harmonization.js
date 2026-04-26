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
  const taxonomyFile = "services/api/src/modules/campaigns/launch-check-taxonomy.ts";
  const campaignsServiceFile = "services/api/src/modules/campaigns/campaigns.service.ts";
  const launchWorkspaceFile = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const sandboxReviewFile = "apps/web-console/src/features/admin/sandbox/sandbox-session-review-screen.tsx";
  const campaignDetailFile = "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx";
  const packageJson = "package.json";

  [taxonomyFile, campaignsServiceFile, launchWorkspaceFile, sandboxReviewFile, campaignDetailFile, packageJson].forEach(ensureExists);

  // Taxonomy placement remains unchanged under lead_readiness.
  ensureContains(taxonomyFile, "lead_materialization_complete", "lead materialization check key in taxonomy");
  ensureContains(taxonomyFile, "category: \"lead_readiness\"", "lead materialization grouped under lead_readiness");

  // API reason/details harmonized to lead-readiness framing.
  ensureContains(campaignsServiceFile, "Lead readiness materialization complete with status", "lead-readiness materialization complete detail");
  ensureContains(campaignsServiceFile, "Lead readiness materialization complete (not required because canonical contacts already exist)", "lead-readiness not-required detail");
  ensureContains(campaignsServiceFile, "Lead readiness blocked: materialization required but incomplete or blocked", "lead-readiness blocked detail");

  // Launch workspace wording harmonization.
  ensureContains(launchWorkspaceFile, "const leadMaterializationReadinessState", "launch workspace materialization readiness state helper");
  ensureContains(launchWorkspaceFile, "Lead readiness materialization state:", "launch workspace lead-readiness materialization state label");
  ensureContains(launchWorkspaceFile, "Lead readiness materialization reason codes:", "launch workspace reason-code harmonization label");
  ensureContains(launchWorkspaceFile, "Sandbox materialization findings are advisory evidence for lead readiness", "launch workspace advisory/authority harmonization wording");

  // Sandbox review wording harmonization.
  ensureContains(sandboxReviewFile, "lead_readiness.materialization_state:", "sandbox lead_readiness materialization state label");
  ensureContains(sandboxReviewFile, "lead_readiness materialization reason codes:", "sandbox reason-code harmonization label");
  ensureContains(
    sandboxReviewFile,
    "This sandbox materialization evidence is advisory and aligned to the launch `lead_readiness` group; live launch authority still depends on lifecycle-gated launch checks.",
    "sandbox advisory vs launch authority harmonization wording"
  );

  // Campaign detail lead readiness card copy aligned to materialization framing.
  ensureContains(campaignDetailFile, "Lead readiness is blocked or pending due to materialization/source quality evidence.", "campaign detail lead-readiness reason harmonization");
  ensureContains(campaignDetailFile, "Resolve lead readiness materialization/source blockers and rerun launch checks.", "campaign detail lead-readiness next-action harmonization");

  // Script wiring.
  ensureContains(packageJson, "step164:lead-materialization-within-lead-readiness-group-and-reason-code-harmonization", "step164 script wiring");
  ensureContains(packageJson, "verify:step164-lead-materialization-within-lead-readiness-group-and-reason-code-harmonization", "verify:step164 script wiring");

  console.log("verify-step-164-lead-materialization-within-lead-readiness-group-and-reason-code-harmonization:ok", {
    verified: [taxonomyFile, campaignsServiceFile, launchWorkspaceFile, sandboxReviewFile, campaignDetailFile, packageJson]
  });
}

main();

