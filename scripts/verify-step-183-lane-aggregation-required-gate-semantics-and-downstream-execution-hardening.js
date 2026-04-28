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
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const launchTaxonomy = "services/api/src/modules/campaigns/launch-check-taxonomy.ts";
  const sequenceEnrollmentsService = "services/api/src/modules/sequence-enrollments/sequence-enrollments.service.ts";
  const sequenceEnrollmentsModule = "services/api/src/modules/sequence-enrollments/sequence-enrollments.module.ts";
  const campaignsApi = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const packageJson = "package.json";

  [
    campaignsService,
    launchTaxonomy,
    sequenceEnrollmentsService,
    sequenceEnrollmentsModule,
    campaignsApi,
    packageJson
  ].forEach(ensureExists);

  ensureContains(campaignsService, "LeadReadinessAggregationResult", "lane aggregation result model");
  ensureContains(campaignsService, "evaluateLaneRequiredChecksPassed", "lane required-pass evaluator");
  ensureContains(
    campaignsService,
    "const leadReadinessAggregation = this.aggregateLeadReadinessChecksForLaneMode",
    "lane aggregation before grouped taxonomy"
  );
  ensureContains(campaignsService, "selectedLane: \"canonical\"", "canonical lane selection semantics");
  ensureContains(campaignsService, "selectedLane: \"candidate\"", "candidate lane selection semantics");
  ensureContains(campaignsService, "selectedLane: \"none\"", "fallback none lane state");
  ensureContains(
    campaignsService,
    "downstream_execution_continuity_ready",
    "downstream execution continuity required check"
  );
  ensureContains(
    campaignsService,
    "candidate_lane_ready_but_canonical_dispatch_substrate_unavailable",
    "candidate-ready unsendable reason code hardening"
  );
  ensureContains(
    campaignsService,
    "const taxonomy = buildLaunchCheckTaxonomyEnvelope(policyChecks);",
    "grouped taxonomy remains canonical output"
  );

  ensureContains(
    launchTaxonomy,
    "downstream_execution_continuity_ready",
    "taxonomy definition for downstream execution continuity check"
  );

  ensureContains(
    sequenceEnrollmentsModule,
    'imports: [DedupeModule, CampaignsModule]',
    "campaigns module dependency for downstream continuity gate"
  );
  ensureContains(
    sequenceEnrollmentsService,
    "const launchChecks = await this.campaignsService.runLaunchChecks(campaign.id);",
    "enrollment-time launch checks continuity revalidation"
  );
  ensureContains(
    sequenceEnrollmentsService,
    "Campaign launch checks no longer satisfy required gate semantics for enrollment",
    "enrollment block message for degraded readiness"
  );

  ensureContains(campaignsApi, "leadReadinessAggregation?: {", "frontend aggregation metadata typing");

  ensureContains(
    packageJson,
    "step183:lane-aggregation-required-gate-semantics-and-downstream-execution-hardening",
    "step183 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step183-lane-aggregation-required-gate-semantics-and-downstream-execution-hardening",
    "verify step183 script wiring"
  );

  console.log("verify-step-183-lane-aggregation-required-gate-semantics-and-downstream-execution-hardening:ok", {
    verified: [
      campaignsService,
      launchTaxonomy,
      sequenceEnrollmentsService,
      sequenceEnrollmentsModule,
      campaignsApi,
      packageJson
    ]
  });
}

main();

