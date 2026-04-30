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
  const systemOps = "services/api/src/modules/system-operations/system-operations.service.ts";
  const packageJson = "package.json";

  [systemOps, packageJson].forEach(ensureExists);

  ensureContains(systemOps, "type LlmLaneRuntimeTelemetry = {", "shared lane runtime telemetry type");
  ensureContains(systemOps, "llmLane: LlmRoutingLane;", "llmLane telemetry field");
  ensureContains(systemOps, "effectiveModel: string;", "effective model telemetry field");
  ensureContains(systemOps, "estimatedCostUsd: number;", "estimated cost telemetry field");
  ensureContains(systemOps, "fallbackUsed: boolean;", "fallback telemetry field");
  ensureContains(systemOps, "reviewRequired: boolean;", "review-required telemetry field");

  ensureContains(systemOps, "private async collectLlmLaneEvaluation(): Promise<LlmLaneEvaluationSnapshot>", "lane evaluation collector");
  ensureContains(systemOps, "candidatePrecisionAfterReview", "assist lane candidate precision criterion");
  ensureContains(systemOps, "provenanceCompletenessRate", "assist lane provenance completeness criterion");
  ensureContains(systemOps, "overrideRate", "assist lane override criterion");
  ensureContains(systemOps, "duplicateOrMismatchRate", "assist lane duplicate/mismatch criterion");

  ensureContains(systemOps, "copyAcceptancePassRate", "composition lane pass-rate criterion");
  ensureContains(systemOps, "structuredOutputValidityRate", "composition structured output validity criterion");
  ensureContains(systemOps, "deterministicFallbackRate", "composition deterministic fallback criterion");
  ensureContains(systemOps, "operatorRevisionFrequency", "composition operator revision criterion");

  ensureContains(systemOps, "llmLaneEvaluation", "health snapshot lane evaluation surface");
  ensureContains(systemOps, "llmLaneObservability", "health snapshot lane observability surface");
  ensureContains(systemOps, "assist_review_required_rate_high", "assist degradation reason code");
  ensureContains(systemOps, "composition_deterministic_fallback_rate_high", "composition degradation reason code");

  ensureContains(systemOps, "private estimateLaneRunCostUsd", "lane cost estimator helper");
  ensureContains(systemOps, "private mostCommonString", "effective model/provider resolver helper");

  ensureContains(
    packageJson,
    "step177:per-lane-evaluation-criteria-cost-telemetry-and-effective-model-observability",
    "step177 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step177-per-lane-evaluation-criteria-cost-telemetry-and-effective-model-observability",
    "verify:step177 script wiring"
  );

  console.log("verify-step-177-per-lane-evaluation-criteria-cost-telemetry-and-effective-model-observability:ok", {
    verified: [systemOps, packageJson]
  });
}

main();

