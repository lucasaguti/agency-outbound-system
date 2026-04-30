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
  const envExample = ".env.example";
  const governancePolicy = "services/api/src/modules/llm-governance/llm-mode-policy.ts";
  const controlPlane = "services/api/src/modules/llm-control-plane/llm-control-plane.service.ts";
  const packageJson = "package.json";

  [envConfig, envExample, governancePolicy, controlPlane, packageJson].forEach(ensureExists);

  ensureContains(envConfig, "LLM_TWO_LANE_ROUTING_PHASE", "routing rollout phase env key");
  ensureContains(envConfig, "phase0_instrument_only", "phase0 enum marker");
  ensureContains(envConfig, "phase1_control_plane_split", "phase1 enum marker");
  ensureContains(envConfig, "phase2_composition_rollout", "phase2 enum marker");
  ensureContains(envConfig, "phase3_assist_rollout", "phase3 enum marker");
  ensureContains(envConfig, "LLM_ASSIST_LANE_ENABLED", "assist lane enable env key");
  ensureContains(envConfig, "LLM_COMPOSITION_LANE_ENABLED", "composition lane enable env key");
  ensureContains(envConfig, "LLM_ASSIST_LANE_KILL_SWITCH_ENABLED", "assist lane kill switch env key");
  ensureContains(envConfig, "LLM_COMPOSITION_LANE_KILL_SWITCH_ENABLED", "composition lane kill switch env key");
  ensureContains(envConfig, "LLM_PROD_ENABLE_ASSIST_LANE", "assist lane prod env gate");
  ensureContains(envConfig, "LLM_PROD_ENABLE_COMPOSITION_LANE", "composition lane prod env gate");

  ensureContains(envExample, "LLM_TWO_LANE_ROUTING_PHASE=phase0_instrument_only", "phase default in env example");
  ensureContains(envExample, "LLM_ASSIST_LANE_ENABLED=true", "assist lane enabled default in env example");
  ensureContains(envExample, "LLM_COMPOSITION_LANE_ENABLED=true", "composition lane enabled default in env example");

  ensureContains(governancePolicy, "lane_env_disabled_in_production", "production lane env policy violation");
  ensureContains(governancePolicy, "isLaneEnabledForEnvironment", "lane environment guard helper");

  ensureContains(controlPlane, "rolloutPhase", "control-plane rollout phase field");
  ensureContains(controlPlane, "rolloutPhaseDescription", "control-plane rollout phase description field");
  ensureContains(controlPlane, "laneEnabledByEnvironment", "per-lane environment enablement field");
  ensureContains(controlPlane, "laneEnabledByConfig", "per-lane config enablement field");
  ensureContains(controlPlane, "laneKillSwitchByConfig", "per-lane kill switch field");
  ensureContains(controlPlane, "laneAllowlistByConfig", "per-lane allowlist field");
  ensureContains(controlPlane, "assist_lane_rollout_phase_not_active", "assist rollout phase guardrail reason");
  ensureContains(controlPlane, "assist_lane_kill_switch_enabled", "assist lane kill switch reason");
  ensureContains(controlPlane, "assist_lane_client_not_allowlisted", "assist lane client allowlist reason");
  ensureContains(controlPlane, "assist_lane_campaign_not_allowlisted", "assist lane campaign allowlist reason");

  ensureContains(packageJson, "step178:two-lane-routing-rollout-phases-environment-guardrails-and-admin-controls", "step178 script wiring");
  ensureContains(
    packageJson,
    "verify:step178-two-lane-routing-rollout-phases-environment-guardrails-and-admin-controls",
    "verify step178 script wiring"
  );

  console.log("verify-step-178-two-lane-routing-rollout-phases-environment-guardrails-and-admin-controls:ok", {
    verified: [envConfig, envExample, governancePolicy, controlPlane, packageJson]
  });
}

main();

