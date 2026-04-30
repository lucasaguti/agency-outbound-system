export type LlmGovernanceDomain = "assist" | "composition";
export type LlmGovernanceMode = "mock" | "live" | "disabled";

type LlmPolicyEnvShape = {
  APP_ENV: "local" | "staging" | "production";
  LLM_PROD_ALLOW_MOCK_ASSIST?: boolean;
  LLM_PROD_ALLOW_MOCK_ASSIST_REASON?: string;
  LLM_PROD_ALLOW_MOCK_COMPOSITION?: boolean;
  LLM_PROD_ALLOW_MOCK_COMPOSITION_REASON?: string;
  LLM_PROD_ENABLE_ASSIST_LANE?: boolean;
  LLM_PROD_ENABLE_COMPOSITION_LANE?: boolean;
};

export type LlmModePolicyAssessment = {
  domain: LlmGovernanceDomain;
  environment: "local" | "staging" | "production";
  mode: LlmGovernanceMode;
  allowedModes: LlmGovernanceMode[];
  modeAllowed: boolean;
  policyCompliant: boolean;
  productionLiveCompliant: boolean;
  wiringReady: boolean;
  liveRequired: boolean;
  mockOverrideActive: boolean;
  mockOverrideReason: string | null;
  violations: string[];
  summary: string;
};

function normalizeReason(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function readOverride(env: LlmPolicyEnvShape, domain: LlmGovernanceDomain): { active: boolean; reason: string | null } {
  if (domain === "assist") {
    return {
      active: env.LLM_PROD_ALLOW_MOCK_ASSIST === true,
      reason: normalizeReason(env.LLM_PROD_ALLOW_MOCK_ASSIST_REASON)
    };
  }

  return {
    active: env.LLM_PROD_ALLOW_MOCK_COMPOSITION === true,
    reason: normalizeReason(env.LLM_PROD_ALLOW_MOCK_COMPOSITION_REASON)
  };
}

function isLaneEnabledForEnvironment(env: LlmPolicyEnvShape, domain: LlmGovernanceDomain): boolean {
  if (env.APP_ENV !== "production") {
    return true;
  }
  if (domain === "assist") {
    return env.LLM_PROD_ENABLE_ASSIST_LANE !== false;
  }
  return env.LLM_PROD_ENABLE_COMPOSITION_LANE !== false;
}

export function resolveAllowedLlmModes(env: LlmPolicyEnvShape, domain: LlmGovernanceDomain): LlmGovernanceMode[] {
  if (env.APP_ENV === "local" || env.APP_ENV === "staging") {
    return ["live", "mock", "disabled"];
  }

  const override = readOverride(env, domain);
  return override.active ? ["live", "mock", "disabled"] : ["live", "disabled"];
}

export function evaluateLlmModePolicy(input: {
  env: LlmPolicyEnvShape;
  domain: LlmGovernanceDomain;
  mode: LlmGovernanceMode;
}): LlmModePolicyAssessment {
  const { env, domain, mode } = input;
  const allowedModes = resolveAllowedLlmModes(env, domain);
  const override = readOverride(env, domain);
  const laneEnabledForEnvironment = isLaneEnabledForEnvironment(env, domain);
  const liveRequired = env.APP_ENV === "production";
  const modeAllowed = allowedModes.includes(mode);
  const violations: string[] = [];

  if (!modeAllowed) {
    violations.push("mode_not_allowed");
  }

  if (env.APP_ENV === "production" && mode === "mock" && override.active && !override.reason) {
    violations.push("mock_override_reason_missing");
  }
  if (env.APP_ENV === "production" && !laneEnabledForEnvironment && mode !== "disabled") {
    violations.push("lane_env_disabled_in_production");
  }

  const policyCompliant = violations.length === 0;
  const productionLiveCompliant = !liveRequired || mode === "live";
  const wiringReady = policyCompliant && mode !== "disabled";

  return {
    domain,
    environment: env.APP_ENV,
    mode,
    allowedModes,
    modeAllowed,
    policyCompliant,
    productionLiveCompliant,
    wiringReady,
    liveRequired,
    mockOverrideActive: override.active,
    mockOverrideReason: override.reason,
    violations,
    summary: `domain=${domain}; env=${env.APP_ENV}; mode=${mode}; allowed=[${allowedModes.join(",")}]; laneEnabledForEnvironment=${String(laneEnabledForEnvironment)}; policyCompliant=${String(policyCompliant)}; productionLiveCompliant=${String(productionLiveCompliant)}; overrideActive=${String(override.active)}`
  };
}

