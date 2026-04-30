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
  const envConfig = "packages/config/src/env.ts";
  const assistConfig = "services/api/src/modules/ingestion-llm-assist/llm-provider-config.service.ts";
  const compositionProvider = "services/api/src/modules/outbound-composition/openai-outbound-composition-provider.service.ts";
  const llmControlPlane = "services/api/src/modules/llm-control-plane/llm-control-plane.service.ts";
  const systemOperations = "services/api/src/modules/system-operations/system-operations.service.ts";
  const envExample = ".env.example";
  const packageJson = "package.json";

  [envConfig, assistConfig, compositionProvider, llmControlPlane, systemOperations, envExample, packageJson].forEach(ensureExists);

  ensureContains(envConfig, "LLM_MODEL_ROUTING_ENABLED", "routing enablement env key");
  ensureContains(envConfig, "LLM_ASSIST_PRIMARY_MODEL", "assist primary model env key");
  ensureContains(envConfig, "LLM_COMPOSITION_PRIMARY_MODEL", "composition primary model env key");
  ensureContains(envConfig, "LLM_ASSIST_REASONING_EFFORT", "assist reasoning env key");
  ensureContains(envConfig, "LLM_COMPOSITION_REASONING_EFFORT", "composition reasoning env key");
  ensureContains(envConfig, "LLM_ASSIST_MAX_COST_USD_PER_RUN", "assist budget env key");
  ensureContains(envConfig, "LLM_COMPOSITION_MAX_COST_USD_PER_RUN", "composition budget env key");
  ensureContains(envConfig, "LLM_ROUTING_LOG_EFFECTIVE_MODEL", "routing logging env key");
  ensureContains(envConfig, "LLM_ROUTING_EVAL_SAMPLING_RATE", "routing eval sampling env key");

  ensureContains(envExample, "LLM_ASSIST_PRIMARY_MODEL=gpt-5.4", "assist lane primary model default");
  ensureContains(envExample, "LLM_COMPOSITION_PRIMARY_MODEL=gpt-5.4-mini", "composition lane primary model default");

  ensureContains(assistConfig, "ASSIST_RESEARCH", "assist routing lane label");
  ensureContains(assistConfig, "LLM_ASSIST_PRIMARY_MODEL", "assist lane model consumption");
  ensureContains(compositionProvider, "LLM_COMPOSITION_PRIMARY_MODEL", "composition lane model consumption");
  ensureContains(compositionProvider, "LLM_MODEL_ROUTING_ENABLED", "composition routing toggle");

  ensureContains(llmControlPlane, "effectiveModelByLane", "control-plane effectiveModelByLane contract");
  ensureContains(llmControlPlane, 'assist: "ASSIST_RESEARCH"', "assist lane contract label");
  ensureContains(llmControlPlane, 'composition: "COMPOSITION"', "composition lane contract label");
  ensureContains(systemOperations, "laneRoutingEnabled", "system-operations routing visibility");
  ensureContains(systemOperations, "effectiveModelByLane", "system-operations per-lane model visibility");

  ensureContains(packageJson, "step174:domain-routed-llm-config-and-control-plane-extension", "step174 script wiring");
  ensureContains(
    packageJson,
    "verify:step174-domain-routed-llm-config-and-control-plane-extension",
    "verify:step174 script wiring"
  );

  console.log("verify-step-174-domain-routed-llm-config-and-control-plane-extension:ok", {
    verified: [envConfig, assistConfig, compositionProvider, llmControlPlane, systemOperations, envExample, packageJson]
  });
}

main();

