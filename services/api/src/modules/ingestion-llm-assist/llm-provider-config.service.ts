import { Injectable } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";

export type LlmMode = "mock" | "live" | "disabled";
type LlmReasoningEffort = "none" | "low" | "medium" | "high" | "xhigh";

type LlmEnvShape = ReturnType<typeof loadAppEnv> & {
  LLM_PROVIDER: "openai";
  LLM_ENABLED: boolean;
  LLM_MODE: LlmMode;
  LLM_MODEL_ROUTING_ENABLED: boolean;
  LLM_OPENAI_API_KEY?: string;
  LLM_OPENAI_BASE_URL: string;
  LLM_OPENAI_ORGANIZATION_ID?: string;
  LLM_OPENAI_PROJECT_ID?: string;
  LLM_OPENAI_MODEL: string;
  LLM_OPENAI_MODEL_SNAPSHOT?: string;
  LLM_OPENAI_REASONING_EFFORT: LlmReasoningEffort;
  LLM_ASSIST_PRIMARY_MODEL: string;
  LLM_COMPOSITION_PRIMARY_MODEL: string;
  LLM_ASSIST_REASONING_EFFORT: LlmReasoningEffort;
  LLM_COMPOSITION_REASONING_EFFORT: LlmReasoningEffort;
  LLM_ASSIST_MAX_COST_USD_PER_RUN: number;
  LLM_COMPOSITION_MAX_COST_USD_PER_RUN: number;
  LLM_ROUTING_LOG_EFFECTIVE_MODEL: boolean;
  LLM_ROUTING_EVAL_SAMPLING_RATE: number;
  LLM_OPENAI_MAX_OUTPUT_TOKENS: number;
  LLM_OPENAI_TIMEOUT_MS: number;
  LLM_OPENAI_STORE: boolean;
  LLM_OPENAI_USE_SNAPSHOT: boolean;
  LLM_OPENAI_PROMPT_CACHE_KEY?: string;
  LLM_ASSIST_ACCOUNT_ENABLED: boolean;
  LLM_ASSIST_CONTACT_ENABLED: boolean;
  LLM_ASSIST_EVIDENCE_REQUIRED: boolean;
  LLM_ASSIST_MIN_EVIDENCE_COUNT: number;
  LLM_ASSIST_FORCE_REVIEW_ON_UNCERTAINTY: boolean;
  LLM_EXECUTION_MAX_ATTEMPTS: number;
  LLM_EXECUTION_RETRY_BASE_MS: number;
  LLM_EXECUTION_RETRY_MAX_MS: number;
  LLM_EXECUTION_RETRY_JITTER: boolean;
  LLM_EXECUTION_MAX_IN_FLIGHT: number;
  LLM_EXECUTION_MAX_QUEUE_DEPTH: number;
  LLM_EXECUTION_WORKER_CONCURRENCY: number;
  LLM_EXECUTION_SYNC_BUDGET_MS: number;
  LLM_EXECUTION_INTERNAL_TOKEN: string;
  LLM_FALLBACK_ENABLED: boolean;
  LLM_FALLBACK_MODEL: string;
  LLM_FALLBACK_ALLOWED_CAPABILITIES: string;
  LLM_CIRCUIT_BREAKER_ENABLED: boolean;
  LLM_CIRCUIT_BREAKER_FAILURE_THRESHOLD: number;
  LLM_CIRCUIT_BREAKER_WINDOW_MS: number;
  LLM_CIRCUIT_BREAKER_OPEN_MS: number;
  LLM_CIRCUIT_BREAKER_HALF_OPEN_PROBES: number;
};

@Injectable()
export class LlmProviderConfigService {
  private readonly env = loadAppEnv() as LlmEnvShape;

  private readonly assistRoutingLane = "ASSIST_RESEARCH" as const;

  get mode(): LlmMode {
    return this.env.LLM_MODE;
  }

  get enabled(): boolean {
    return this.env.LLM_ENABLED;
  }

  get provider(): "openai" {
    return this.env.LLM_PROVIDER;
  }

  get modelRoutingEnabled(): boolean {
    return this.env.LLM_MODEL_ROUTING_ENABLED;
  }

  get openAiApiKey(): string | undefined {
    const key = this.env.LLM_OPENAI_API_KEY?.trim();
    return key && key.length > 0 ? key : undefined;
  }

  get openAiBaseUrl(): string {
    return this.env.LLM_OPENAI_BASE_URL;
  }

  get openAiOrganizationId(): string | undefined {
    const value = this.env.LLM_OPENAI_ORGANIZATION_ID?.trim();
    return value && value.length > 0 ? value : undefined;
  }

  get openAiProjectId(): string | undefined {
    const value = this.env.LLM_OPENAI_PROJECT_ID?.trim();
    return value && value.length > 0 ? value : undefined;
  }

  get reasoningEffort(): LlmReasoningEffort {
    if (this.modelRoutingEnabled) {
      return this.env.LLM_ASSIST_REASONING_EFFORT;
    }
    return this.env.LLM_OPENAI_REASONING_EFFORT;
  }

  get maxOutputTokens(): number {
    return this.env.LLM_OPENAI_MAX_OUTPUT_TOKENS;
  }

  get timeoutMs(): number {
    return this.env.LLM_OPENAI_TIMEOUT_MS;
  }

  get storeResponses(): boolean {
    return this.env.LLM_OPENAI_STORE;
  }

  get promptCacheKey(): string | undefined {
    const value = this.env.LLM_OPENAI_PROMPT_CACHE_KEY?.trim();
    return value && value.length > 0 ? value : undefined;
  }

  get accountAssistEnabled(): boolean {
    return this.env.LLM_ASSIST_ACCOUNT_ENABLED;
  }

  get contactAssistEnabled(): boolean {
    return this.env.LLM_ASSIST_CONTACT_ENABLED;
  }

  get evidenceRequired(): boolean {
    return this.env.LLM_ASSIST_EVIDENCE_REQUIRED;
  }

  get minEvidenceCount(): number {
    return this.env.LLM_ASSIST_MIN_EVIDENCE_COUNT;
  }

  get forceReviewOnUncertainty(): boolean {
    return this.env.LLM_ASSIST_FORCE_REVIEW_ON_UNCERTAINTY;
  }

  get executionMaxAttempts(): number {
    return this.env.LLM_EXECUTION_MAX_ATTEMPTS;
  }

  get executionRetryBaseMs(): number {
    return this.env.LLM_EXECUTION_RETRY_BASE_MS;
  }

  get executionRetryMaxMs(): number {
    return this.env.LLM_EXECUTION_RETRY_MAX_MS;
  }

  get executionRetryJitter(): boolean {
    return this.env.LLM_EXECUTION_RETRY_JITTER;
  }

  get executionMaxInFlight(): number {
    return this.env.LLM_EXECUTION_MAX_IN_FLIGHT;
  }

  get executionMaxQueueDepth(): number {
    return this.env.LLM_EXECUTION_MAX_QUEUE_DEPTH;
  }

  get executionWorkerConcurrency(): number {
    return this.env.LLM_EXECUTION_WORKER_CONCURRENCY;
  }

  get executionSyncBudgetMs(): number {
    return this.env.LLM_EXECUTION_SYNC_BUDGET_MS;
  }

  get executionInternalToken(): string {
    return this.env.LLM_EXECUTION_INTERNAL_TOKEN;
  }

  get fallbackEnabled(): boolean {
    return this.env.LLM_FALLBACK_ENABLED;
  }

  get fallbackModel(): string {
    return this.env.LLM_FALLBACK_MODEL;
  }

  get fallbackAllowedCapabilities(): string[] {
    return this.env.LLM_FALLBACK_ALLOWED_CAPABILITIES.split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);
  }

  get circuitBreakerEnabled(): boolean {
    return this.env.LLM_CIRCUIT_BREAKER_ENABLED;
  }

  get circuitBreakerFailureThreshold(): number {
    return this.env.LLM_CIRCUIT_BREAKER_FAILURE_THRESHOLD;
  }

  get circuitBreakerWindowMs(): number {
    return this.env.LLM_CIRCUIT_BREAKER_WINDOW_MS;
  }

  get circuitBreakerOpenMs(): number {
    return this.env.LLM_CIRCUIT_BREAKER_OPEN_MS;
  }

  get circuitBreakerHalfOpenProbes(): number {
    return this.env.LLM_CIRCUIT_BREAKER_HALF_OPEN_PROBES;
  }

  get modelAlias(): string {
    const primary = this.env.LLM_ASSIST_PRIMARY_MODEL?.trim();
    if (primary) {
      return primary;
    }
    return this.env.LLM_OPENAI_MODEL;
  }

  resolveModel(): string {
    const primary = this.env.LLM_ASSIST_PRIMARY_MODEL?.trim();
    if (primary) {
      return primary;
    }
    if (this.env.LLM_OPENAI_USE_SNAPSHOT && this.env.LLM_OPENAI_MODEL_SNAPSHOT?.trim()) {
      return this.env.LLM_OPENAI_MODEL_SNAPSHOT.trim();
    }
    return this.env.LLM_OPENAI_MODEL;
  }

  get laneDefinitions() {
    return {
      assist: this.assistRoutingLane,
      composition: "COMPOSITION" as const
    };
  }

  get assistPrimaryModelAlias(): string {
    return this.env.LLM_ASSIST_PRIMARY_MODEL;
  }

  get assistMaxCostUsdPerRun(): number {
    return this.env.LLM_ASSIST_MAX_COST_USD_PER_RUN;
  }

  get routingLogEffectiveModel(): boolean {
    return this.env.LLM_ROUTING_LOG_EFFECTIVE_MODEL;
  }

  get routingEvalSamplingRate(): number {
    return this.env.LLM_ROUTING_EVAL_SAMPLING_RATE;
  }

  validateLiveConfiguration(): { ok: boolean; reasons: string[] } {
    const reasons: string[] = [];
    if (!this.enabled) {
      reasons.push("llm_disabled");
    }
    if (this.mode !== "live") {
      reasons.push("llm_mode_not_live");
    }
    if (!this.openAiApiKey) {
      reasons.push("missing_openai_api_key");
    }
    if (!this.modelAlias.trim()) {
      reasons.push("missing_openai_model_alias");
    }
    return { ok: reasons.length === 0, reasons };
  }
}

