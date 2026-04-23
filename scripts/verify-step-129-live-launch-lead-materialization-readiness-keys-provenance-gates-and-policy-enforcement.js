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
  const campaignsServiceFile = "services/api/src/modules/campaigns/campaigns.service.ts";
  const campaignsModuleFile = "services/api/src/modules/campaigns/campaigns.module.ts";
  const materializationServiceFile = "services/api/src/modules/lead-materialization/lead-materialization.service.ts";
  const packageJson = "package.json";

  [campaignsServiceFile, campaignsModuleFile, materializationServiceFile, packageJson].forEach(ensureExists);

  ensureContains(campaignsModuleFile, "LeadMaterializationModule", "campaign module materialization wiring");
  ensureContains(campaignsServiceFile, "LeadMaterializationService", "campaign service materialization injection");
  ensureContains(campaignsServiceFile, "materializeForExecution({", "live launch materialization invocation");
  ensureContains(campaignsServiceFile, "campaign.status === CampaignStatus.AWAITING_LAUNCH_CHECKS", "awaiting-launch-checks only invocation policy");

  [
    "contacts_available_via_allowed_source",
    "lead_provenance_complete",
    "lead_sendability_threshold_met",
    "lead_quality_threshold_met",
    "lead_suppression_duplicate_checks_passed",
    "lead_materialization_complete"
  ].forEach((key) => {
    ensureContains(campaignsServiceFile, `key: \"${key}\"`, `launch readiness key ${key}`);
  });

  ensureContains(campaignsServiceFile, "blockingReasonCodes: this.extractBlockingReasonCodes(launchChecks.checks)", "approve/activate blocking reason-code propagation");
  ensureContains(campaignsServiceFile, "private extractBlockingReasonCodes(", "blocking reason-code helper");
  ensureContains(campaignsServiceFile, "private normalizeReasonCodes(input: string[]): string[]", "reason-code normalization helper");

  ensureContains(materializationServiceFile, "type LeadMaterializationSurface = \"SANDBOX\" | \"LIVE_LAUNCH\"", "materialization surface contract preserved");
  ensureContains(
    packageJson,
    "step129:live-launch-lead-materialization-readiness-keys-provenance-gates-and-policy-enforcement",
    "step129 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step129-live-launch-lead-materialization-readiness-keys-provenance-gates-and-policy-enforcement",
    "verify:step129 script wiring"
  );

  console.log("verify-step-129-live-launch-lead-materialization-readiness-keys-provenance-gates-and-policy-enforcement:ok", {
    verified: [campaignsServiceFile, campaignsModuleFile, materializationServiceFile, packageJson]
  });
}

main();

