import type { AppEnv } from "./env";

export type RuntimeGuardrailCode =
  | "provider_config_missing"
  | "provider_config_invalid"
  | "internal_token_missing"
  | "internal_token_invalid"
  | "mock_mode_forbidden"
  | "runtime_policy_violation";

export type RuntimeGuardrailIssue = {
  code: RuntimeGuardrailCode;
  field: string;
  message: string;
};

export function isStrictRuntimeEnv(env: Pick<AppEnv, "APP_ENV">): boolean {
  return env.APP_ENV === "staging" || env.APP_ENV === "production";
}

export function isDevLikeToken(token: string | null | undefined): boolean {
  const normalized = String(token ?? "").trim().toLowerCase();
  if (!normalized) return false;
  return (
    normalized.startsWith("dev-") ||
    normalized.startsWith("dev_") ||
    normalized.includes("test-token") ||
    normalized.includes("-mock-")
  );
}

export function evaluateRuntimeGuardrails(
  env: AppEnv,
  service: "api" | "worker" | "scheduler"
): RuntimeGuardrailIssue[] {
  const issues: RuntimeGuardrailIssue[] = [];
  const strict = isStrictRuntimeEnv(env);

  if (strict && env.ALLOW_MOCK_EMAIL_DELIVERY) {
    issues.push({
      code: "mock_mode_forbidden",
      field: "ALLOW_MOCK_EMAIL_DELIVERY",
      message: "Mock email delivery override is forbidden in staging/production."
    });
  }

  if (strict && env.ALLOW_DEV_INTERNAL_TOKENS) {
    issues.push({
      code: "runtime_policy_violation",
      field: "ALLOW_DEV_INTERNAL_TOKENS",
      message: "Dev internal token override is forbidden in staging/production."
    });
  }

  if (strict && (env.ALLOW_MOCK_LLM_RUNTIME || env.LLM_MODE === "mock")) {
    issues.push({
      code: "runtime_policy_violation",
      field: "LLM_MODE",
      message: "Mock LLM runtime is forbidden in staging/production."
    });
  }

  if (service === "api" || service === "worker") {
    const tokens: Array<{ key: "LLM_EXECUTION_INTERNAL_TOKEN" | "OUTBOUND_COMPOSITION_INTERNAL_TOKEN" | "WEEKLY_REPORT_INTERNAL_TOKEN"; value: string }> = [
      { key: "LLM_EXECUTION_INTERNAL_TOKEN", value: env.LLM_EXECUTION_INTERNAL_TOKEN },
      { key: "OUTBOUND_COMPOSITION_INTERNAL_TOKEN", value: env.OUTBOUND_COMPOSITION_INTERNAL_TOKEN },
      { key: "WEEKLY_REPORT_INTERNAL_TOKEN", value: env.WEEKLY_REPORT_INTERNAL_TOKEN }
    ];

    for (const token of tokens) {
      const trimmed = token.value?.trim();
      if (!trimmed) {
        issues.push({
          code: "internal_token_missing",
          field: token.key,
          message: `${token.key} is required for internal protected endpoints.`
        });
        continue;
      }

      if (isDevLikeToken(trimmed) && (strict || !env.ALLOW_DEV_INTERNAL_TOKENS)) {
        issues.push({
          code: "internal_token_invalid",
          field: token.key,
          message: `${token.key} uses a dev-like token but overrides are not allowed in this environment.`
        });
      }
    }

    const sendGridKey = env.SENDGRID_API_KEY?.trim();
    if (!sendGridKey) {
      if (!(env.APP_ENV === "local" && env.ALLOW_MOCK_EMAIL_DELIVERY)) {
        issues.push({
          code: "provider_config_missing",
          field: "SENDGRID_API_KEY",
          message: "SENDGRID_API_KEY is required unless local mock delivery is explicitly enabled."
        });
      }
    } else {
      if (!sendGridKey.startsWith("SG.")) {
        issues.push({
          code: "provider_config_invalid",
          field: "SENDGRID_API_KEY",
          message: "SENDGRID_API_KEY format is invalid."
        });
      }
      if (sendGridKey.startsWith("SG.TEST") && !(env.APP_ENV === "local" && env.ALLOW_MOCK_EMAIL_DELIVERY)) {
        issues.push({
          code: strict ? "mock_mode_forbidden" : "provider_config_invalid",
          field: "SENDGRID_API_KEY",
          message: "Test SendGrid key is only allowed in local with ALLOW_MOCK_EMAIL_DELIVERY=true."
        });
      }
    }
  }

  return issues;
}

