import { z } from "zod";
import { evaluateRuntimeGuardrails } from "./runtime-policy";

const booleanFromString = z
  .union([z.boolean(), z.string()])
  .transform((value) => {
    if (typeof value === "boolean") return value;
    return ["1", "true", "yes", "on"].includes(value.toLowerCase());
  });

const llmModeSchema = z.enum(["mock", "live", "disabled"]);
const llmReasoningEffortSchema = z.enum(["none", "low", "medium", "high", "xhigh"]);
const llmRoutingPhaseSchema = z.enum([
  "phase0_instrument_only",
  "phase1_control_plane_split",
  "phase2_composition_rollout",
  "phase3_assist_rollout"
]);

export const appEnvSchema = z.object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    APP_ENV: z.enum(["local", "staging", "production"]).default("local"),

    API_PORT: z.coerce.number().int().positive().default(4000),
    WEB_CONSOLE_PORT: z.coerce.number().int().positive().default(3000),
    APP_BASE_URL: z.string().url().default("http://localhost:3000"),
    NEXT_PUBLIC_API_BASE_URL: z.string().min(1).default("http://localhost:4000/api"),

    DATABASE_URL: z.string().min(1),
    REDIS_URL: z.string().min(1),

    S3_ENDPOINT: z.string().min(1),
    S3_REGION: z.string().min(1).default("us-east-1"),
    S3_ACCESS_KEY: z.string().min(1),
    S3_SECRET_KEY: z.string().min(1),
    S3_BUCKET: z.string().min(1),
    S3_FORCE_PATH_STYLE: booleanFromString.default(true),

    SENDGRID_API_KEY: z.string().optional(),
    SENDGRID_EVENT_WEBHOOK_SIGNING_PUBLIC_KEY: z.string().optional(),
    SENDGRID_PARSE_WEBHOOK_TOKEN: z.string().optional(),
    SENDGRID_AUTH_DOMAIN_SYNC_ENABLED: booleanFromString.default(false),
    SENDGRID_AUTO_LINK_EXISTING_ON_DUPLICATE_DOMAIN: booleanFromString.default(false),
    SENDGRID_AUTH_DOMAIN_API_BASE_URL: z.string().url().default("https://api.sendgrid.com"),
    DEFAULT_DMARC_RUA_MAILBOX: z.string().email().default("dmarc@bayesite.com"),
    ALLOW_MOCK_EMAIL_DELIVERY: booleanFromString.default(false),

    TELEGRAM_BOT_TOKEN: z.string().optional(),
    TELEGRAM_ALERT_CHAT_ID: z.string().optional(),
    TELEGRAM_CHAT_ID: z.string().optional(),

    JWT_SECRET: z.string().min(1).default("dev-jwt-secret-change-me"),
    JWT_EXPIRES_IN: z.string().min(1).default("8h"),
    SESSION_COOKIE_NAME: z.string().min(1).default("agencyos_session"),
    SESSION_SECRET: z.string().min(16).default("change-me-session-secret"),
    AUTH_COOKIE_NAME: z.string().min(1).default("agencyos_session"),
    AUTH_SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(24 * 30).default(12),
    AUTH_LOGIN_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).max(60 * 60 * 1000).default(10 * 60 * 1000),
    AUTH_LOGIN_RATE_LIMIT_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(100).default(10),
    SEED_ADMIN_EMAIL: z.string().email().default("admin@agencyos.local"),
    SEED_ADMIN_PASSWORD: z.string().min(8).default("OperatorPass123!"),

    LLM_PROVIDER: z.enum(["openai"]).default("openai"),
    LLM_ENABLED: booleanFromString.default(true),
    LLM_MODE: llmModeSchema.default("mock"),
    LLM_MODEL_ROUTING_ENABLED: booleanFromString.default(false),

    OPENAI_API_KEY: z.string().optional(),
    LLM_OPENAI_API_KEY: z.string().optional(),
    LLM_OPENAI_BASE_URL: z.string().url().default("https://api.openai.com/v1"),
    LLM_OPENAI_ORGANIZATION_ID: z.string().optional(),
    LLM_OPENAI_PROJECT_ID: z.string().optional(),
    LLM_OPENAI_MODEL: z.string().min(1).default("gpt-5.2"),
    LLM_OPENAI_MODEL_SNAPSHOT: z.string().optional(),
    LLM_OPENAI_REASONING_EFFORT: llmReasoningEffortSchema.default("low"),
    LLM_ASSIST_PRIMARY_MODEL: z.string().min(1).default("gpt-5.4"),
    LLM_COMPOSITION_PRIMARY_MODEL: z.string().min(1).default("gpt-5.4-mini"),
    LLM_ASSIST_REASONING_EFFORT: llmReasoningEffortSchema.default("low"),
    LLM_COMPOSITION_REASONING_EFFORT: llmReasoningEffortSchema.default("low"),
    LLM_ASSIST_MAX_COST_USD_PER_RUN: z.coerce.number().min(0).max(100).default(1.5),
    LLM_COMPOSITION_MAX_COST_USD_PER_RUN: z.coerce.number().min(0).max(100).default(0.75),
    LLM_ROUTING_LOG_EFFECTIVE_MODEL: booleanFromString.default(true),
    LLM_ROUTING_EVAL_SAMPLING_RATE: z.coerce.number().min(0).max(1).default(0),
    LLM_TWO_LANE_ROUTING_PHASE: llmRoutingPhaseSchema.default("phase0_instrument_only"),
    LLM_ASSIST_LANE_ENABLED: booleanFromString.default(true),
    LLM_COMPOSITION_LANE_ENABLED: booleanFromString.default(true),
    LLM_ASSIST_LANE_KILL_SWITCH_ENABLED: booleanFromString.default(false),
    LLM_COMPOSITION_LANE_KILL_SWITCH_ENABLED: booleanFromString.default(false),
    LLM_ASSIST_LANE_ALLOWLIST_CLIENT_IDS: z.string().default(""),
    LLM_ASSIST_LANE_ALLOWLIST_CAMPAIGN_IDS: z.string().default(""),
    LLM_COMPOSITION_LANE_ALLOWLIST_CLIENT_IDS: z.string().default(""),
    LLM_COMPOSITION_LANE_ALLOWLIST_CAMPAIGN_IDS: z.string().default(""),
    LLM_PROD_ENABLE_ASSIST_LANE: booleanFromString.default(true),
    LLM_PROD_ENABLE_COMPOSITION_LANE: booleanFromString.default(true),
    LLM_OPENAI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(64).max(8192).default(1200),
    LLM_OPENAI_TIMEOUT_MS: z.coerce.number().int().min(5000).max(120000).default(30000),
    LLM_OPENAI_STORE: booleanFromString.default(false),
    LLM_OPENAI_USE_SNAPSHOT: booleanFromString.default(false),
    LLM_OPENAI_PROMPT_CACHE_KEY: z.string().optional(),

    LLM_ASSIST_ACCOUNT_ENABLED: booleanFromString.default(true),
    LLM_ASSIST_CONTACT_ENABLED: booleanFromString.default(true),
    LLM_ASSIST_EVIDENCE_REQUIRED: booleanFromString.default(true),
    LLM_ASSIST_MIN_EVIDENCE_COUNT: z.coerce.number().int().min(1).max(10).default(1),
    LLM_ASSIST_FORCE_REVIEW_ON_UNCERTAINTY: booleanFromString.default(true),

    LLM_EXECUTION_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(3),
    LLM_EXECUTION_RETRY_BASE_MS: z.coerce.number().int().min(100).max(120000).default(2000),
    LLM_EXECUTION_RETRY_MAX_MS: z.coerce.number().int().min(200).max(300000).default(20000),
    LLM_EXECUTION_RETRY_JITTER: booleanFromString.default(true),
    LLM_EXECUTION_MAX_IN_FLIGHT: z.coerce.number().int().min(1).max(100).default(10),
    LLM_EXECUTION_MAX_QUEUE_DEPTH: z.coerce.number().int().min(1).max(20000).default(1000),
    LLM_EXECUTION_WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(5),
    LLM_EXECUTION_SYNC_BUDGET_MS: z.coerce.number().int().min(1000).max(120000).default(5000),
    LLM_EXECUTION_INTERNAL_TOKEN: z.string().min(1),

    OUTBOUND_COMPOSITION_INTERNAL_TOKEN: z.string().min(1),
    OUTBOUND_COMPOSITION_QUEUE_ENABLED: booleanFromString.default(false),
    SENDING_IDENTITY_DNS_INTERNAL_TOKEN: z.string().min(1),
    OUTBOUND_COMPOSITION_PREAPPROVAL_GUARDRAIL_FAILURE_THRESHOLD: z.coerce.number().int().min(1).max(100).default(3),
    OUTBOUND_COMPOSITION_PREAPPROVAL_VALIDATION_FAILURE_THRESHOLD: z.coerce.number().int().min(1).max(100).default(3),
    OUTBOUND_COMPOSITION_PREAPPROVAL_LOOKBACK_HOURS: z.coerce.number().int().min(1).max(24 * 30).default(24),

    WEEKLY_REPORT_INTERNAL_TOKEN: z.string().min(1),
    WEEKLY_REPORT_STALE_THRESHOLD_HOURS: z.coerce.number().int().min(24).max(24 * 30).default(196),
    PREFLIGHT_STALE_THRESHOLD_HOURS: z.coerce.number().int().min(1).max(24 * 30).default(24),
    ALLOW_DEV_INTERNAL_TOKENS: booleanFromString.default(false),
    ALLOW_MOCK_LLM_RUNTIME: booleanFromString.default(false),
    LLM_PROD_ALLOW_MOCK_ASSIST: booleanFromString.default(false),
    LLM_PROD_ALLOW_MOCK_ASSIST_REASON: z.string().optional(),
    LLM_PROD_ALLOW_MOCK_COMPOSITION: booleanFromString.default(false),
    LLM_PROD_ALLOW_MOCK_COMPOSITION_REASON: z.string().optional(),

    LLM_FALLBACK_ENABLED: booleanFromString.default(false),
    LLM_FALLBACK_MODEL: z.string().min(1).default("gpt-5-mini"),
    LLM_FALLBACK_ALLOWED_CAPABILITIES: z.string().default("summary,notes"),

    LLM_CIRCUIT_BREAKER_ENABLED: booleanFromString.default(true),
    LLM_CIRCUIT_BREAKER_FAILURE_THRESHOLD: z.coerce.number().int().min(1).max(100).default(5),
    LLM_CIRCUIT_BREAKER_WINDOW_MS: z.coerce.number().int().min(1000).max(600000).default(120000),
    LLM_CIRCUIT_BREAKER_OPEN_MS: z.coerce.number().int().min(1000).max(600000).default(60000),
    LLM_CIRCUIT_BREAKER_HALF_OPEN_PROBES: z.coerce.number().int().min(1).max(20).default(2),

    CANDIDATE_FIRST_BUSINESS_LAUNCH_ENABLED: booleanFromString.default(false),
    CANDIDATE_FIRST_BUSINESS_LAUNCH_TENANT_ALLOWLIST: z.string().default(""),
    CANDIDATE_FIRST_BUSINESS_LAUNCH_CLIENT_ALLOWLIST: z.string().default(""),
    CANDIDATE_FIRST_AGENCY_LAUNCH_ENABLED: booleanFromString.default(false),
    CANDIDATE_FIRST_AGENCY_LAUNCH_TENANT_ALLOWLIST: z.string().default(""),
    CANDIDATE_FIRST_AGENCY_LAUNCH_CLIENT_ALLOWLIST: z.string().default(""),

    AUTO_MATERIALIZATION_ENABLED: booleanFromString.default(true),
    AUTO_MATERIALIZATION_ALLOWED_SURFACES: z.string().default("SANDBOX,LIVE_LAUNCH"),
    MAX_MATERIALIZED_LEADS_PER_RUN: z.coerce.number().int().min(1).max(500).default(150),
    MIN_SENDABILITY_SCORE: z.coerce.number().min(0).max(1).default(0.7),
    MIN_CONFIDENCE_SCORE: z.coerce.number().min(0).max(1).default(0.65),
    REQUIRE_HUMAN_REVIEW_ABOVE_RISK_THRESHOLD: booleanFromString.default(true),

    WEEKLY_REPORT_WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(5),
    SCHEDULER_DUE_SEQUENCE_CRON: z.string().min(1).default("*/5 * * * *"),
    SCHEDULER_WEEKLY_REPORT_CRON: z.string().min(1).default("0 8 * * 1"),
    SCHEDULER_MAINTENANCE_CRON: z.string().min(1).default("0 */6 * * *"),
    SCHEDULER_DNS_VERIFICATION_CRON: z.string().min(1).default("*/2 * * * *")
  });

export type AppEnv = z.infer<typeof appEnvSchema>;

export function loadAppEnv(input: NodeJS.ProcessEnv = process.env): AppEnv {
  return appEnvSchema.parse(input);
}

export function assertCriticalEnv(service: "api" | "worker" | "scheduler", env: AppEnv): void {
  const missing: string[] = [];

  const requireValue = (key: keyof AppEnv) => {
    const value = env[key];
    if (value === null || value === undefined || (typeof value === "string" && value.trim().length === 0)) {
      missing.push(String(key));
    }
  };

  requireValue("REDIS_URL");

  if (service === "api" || service === "worker") {
    requireValue("DATABASE_URL");
  }

  if (service === "api") {
    requireValue("S3_ENDPOINT");
    requireValue("S3_BUCKET");
  }

  if (service === "worker") {
    if (!(env.APP_ENV === "local" && env.ALLOW_MOCK_EMAIL_DELIVERY)) {
      requireValue("SENDGRID_API_KEY");
    }
  }

  if (service === "api" || service === "worker") {
    requireValue("LLM_EXECUTION_INTERNAL_TOKEN");
    requireValue("OUTBOUND_COMPOSITION_INTERNAL_TOKEN");
    requireValue("SENDING_IDENTITY_DNS_INTERNAL_TOKEN");
    requireValue("WEEKLY_REPORT_INTERNAL_TOKEN");
  }

  const guardrailIssues = evaluateRuntimeGuardrails(env, service);
  if (guardrailIssues.length > 0) {
    missing.push(...guardrailIssues.map((issue) => `${issue.code}:${issue.field}`));
  }

  if (missing.length > 0) {
    throw new Error(`[config] Missing critical env for ${service}: ${missing.join(", ")}`);
  }
}
