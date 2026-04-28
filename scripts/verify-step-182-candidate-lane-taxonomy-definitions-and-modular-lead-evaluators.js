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
  const taxonomy = "services/api/src/modules/campaigns/launch-check-taxonomy.ts";
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const campaignsApi = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const packageJson = "package.json";

  [taxonomy, campaignsService, campaignsApi, packageJson].forEach(ensureExists);

  ensureContains(taxonomy, "candidate_provenance_complete", "candidate provenance check definition");
  ensureContains(taxonomy, "candidate_sendability_threshold_met", "candidate sendability check definition");
  ensureContains(taxonomy, "candidate_quality_threshold_met", "candidate quality check definition");
  ensureContains(
    taxonomy,
    "candidate_suppression_duplicate_checks_passed",
    "candidate suppression/duplicate check definition"
  );
  ensureContains(taxonomy, "candidate_handoff_readiness_complete", "candidate handoff readiness check definition");
  ensureContains(taxonomy, 'lane?: "canonical" | "candidate";', "lane metadata on launch-check evaluation");
  ensureContains(
    taxonomy,
    'laneMode?: "CANONICAL_ONLY" | "CANDIDATE_ONLY" | "CANONICAL_OR_CANDIDATE";',
    "laneMode metadata on launch-check evaluation"
  );
  ensureContains(taxonomy, "laneSource?: string;", "laneSource metadata on launch-check evaluation");

  ensureContains(campaignsService, "evaluateCanonicalLeadReadinessChecks", "canonical lane evaluator helper");
  ensureContains(campaignsService, "evaluateCandidateLeadReadinessChecks", "candidate lane evaluator helper");
  ensureContains(campaignsService, "evaluateSharedSuppressionDuplicateInvariant", "shared safety invariant helper");
  ensureContains(campaignsService, "aggregateLeadReadinessChecksForLaneMode", "future lane aggregator seam");
  ensureContains(
    campaignsService,
    "const taxonomy = buildLaunchCheckTaxonomyEnvelope(policyChecks);",
    "grouped taxonomy remains canonical output"
  );

  ensureContains(campaignsApi, 'lane?: "canonical" | "candidate";', "frontend lane metadata typing");

  ensureContains(
    packageJson,
    "step182:candidate-lane-taxonomy-definitions-and-modular-lead-evaluators",
    "step182 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step182-candidate-lane-taxonomy-definitions-and-modular-lead-evaluators",
    "verify step182 script wiring"
  );

  console.log("verify-step-182-candidate-lane-taxonomy-definitions-and-modular-lead-evaluators:ok", {
    verified: [taxonomy, campaignsService, campaignsApi, packageJson]
  });
}

main();

