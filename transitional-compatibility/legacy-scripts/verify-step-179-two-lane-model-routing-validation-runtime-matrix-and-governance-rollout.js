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
  const docsGovernance = "docs/operations/two-lane-model-routing-governance-and-rollout.md";
  const runtimeMatrix = "docs/operations/runtime-validation-matrix.md";
  const systemOps = "services/api/src/modules/system-operations/system-operations.service.ts";
  const controlPlane = "services/api/src/modules/llm-control-plane/llm-control-plane.service.ts";
  const governance = "services/api/src/modules/llm-governance/llm-mode-policy.ts";
  const envConfig = "packages/config/src/env.ts";
  const packageJson = "package.json";

  const stepVerifierChain = [
    "scripts/verify-step-174-domain-routed-llm-config-and-control-plane-extension.js",
    "scripts/verify-step-175-assist-research-lane-routing-for-gpt-5-4-and-evidence-first-execution.js",
    "scripts/verify-step-176-composition-lane-routing-for-gpt-5-4-mini-with-deterministic-fallback-retention.js",
    "scripts/verify-step-177-per-lane-evaluation-criteria-cost-telemetry-and-effective-model-observability.js",
    "scripts/verify-step-178-two-lane-routing-rollout-phases-environment-guardrails-and-admin-controls.js"
  ];

  [docsGovernance, runtimeMatrix, systemOps, controlPlane, governance, envConfig, packageJson, ...stepVerifierChain].forEach(
    ensureExists
  );

  ensureContains(docsGovernance, "Primary model: `gpt-5.4`", "assist lane primary model docs");
  ensureContains(docsGovernance, "Primary model: `gpt-5.4-mini`", "composition lane primary model docs");
  ensureContains(docsGovernance, "Routing is by **domain semantics**", "domain-based routing rationale docs");
  ensureContains(docsGovernance, "Deterministic composition fallback remains intact.", "deterministic fallback retention docs");
  ensureContains(docsGovernance, "Assist review-required and override workflow remains intact.", "assist review controls retention docs");
  ensureContains(docsGovernance, "does **not** solve broader acquisition/scraper hardening", "explicit non-goal docs");

  ensureContains(runtimeMatrix, "Step 179 two-lane model routing validation / runtime matrix / governance rollout trust gates", "step179 runtime matrix trust gate section");
  ensureContains(runtimeMatrix, "RUNTIME179-ROUTING-001", "step179 routing matrix entry");
  ensureContains(runtimeMatrix, "RUNTIME179-GUARDRAILS-001", "step179 guardrails matrix entry");
  ensureContains(runtimeMatrix, "RUNTIME179-OBSERVE-001", "step179 observability matrix entry");

  ensureContains(envConfig, "LLM_TWO_LANE_ROUTING_PHASE", "step178 rollout phase env config retained");
  ensureContains(controlPlane, "rolloutPhase", "step178 rollout phase control-plane retained");
  ensureContains(governance, "lane_env_disabled_in_production", "step178 lane env guardrail retained");
  ensureContains(systemOps, "type LlmLaneRuntimeTelemetry = {", "step177 lane telemetry retained");

  ensureContains(packageJson, "step174:domain-routed-llm-config-and-control-plane-extension", "step174 script wiring retained");
  ensureContains(packageJson, "step175:assist-research-lane-routing-for-gpt-5-4-and-evidence-first-execution", "step175 script wiring retained");
  ensureContains(packageJson, "step176:composition-lane-routing-for-gpt-5-4-mini-with-deterministic-fallback-retention", "step176 script wiring retained");
  ensureContains(packageJson, "step177:per-lane-evaluation-criteria-cost-telemetry-and-effective-model-observability", "step177 script wiring retained");
  ensureContains(packageJson, "step178:two-lane-routing-rollout-phases-environment-guardrails-and-admin-controls", "step178 script wiring retained");
  ensureContains(packageJson, "step179:two-lane-model-routing-validation-runtime-matrix-and-governance-rollout", "step179 script wiring");

  ensureContains(packageJson, "verify:step174-domain-routed-llm-config-and-control-plane-extension", "verify step174 script wiring retained");
  ensureContains(packageJson, "verify:step175-assist-research-lane-routing-for-gpt-5-4-and-evidence-first-execution", "verify step175 script wiring retained");
  ensureContains(packageJson, "verify:step176-composition-lane-routing-for-gpt-5-4-mini-with-deterministic-fallback-retention", "verify step176 script wiring retained");
  ensureContains(packageJson, "verify:step177-per-lane-evaluation-criteria-cost-telemetry-and-effective-model-observability", "verify step177 script wiring retained");
  ensureContains(packageJson, "verify:step178-two-lane-routing-rollout-phases-environment-guardrails-and-admin-controls", "verify step178 script wiring retained");
  ensureContains(packageJson, "verify:step179-two-lane-model-routing-validation-runtime-matrix-and-governance-rollout", "verify step179 script wiring");

  console.log("verify-step-179-two-lane-model-routing-validation-runtime-matrix-and-governance-rollout:ok", {
    verified: [docsGovernance, runtimeMatrix, systemOps, controlPlane, governance, envConfig, packageJson, ...stepVerifierChain]
  });
}

main();

