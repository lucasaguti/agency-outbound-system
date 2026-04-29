import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { QUEUE_NAMES } from "@repo/contracts";
import { loadAppEnv } from "@repo/config";
import {
  CampaignCompositionPolicy,
  LlmAssistFailureClass,
  LlmAssistExecutionStatus,
  TemplateStatus,
  TemplateType
} from "@repo/db";
import Redis from "ioredis";
import { Queue } from "bullmq";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { evaluateLlmModePolicy } from "../llm-governance/llm-mode-policy";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import type { TenantRequestContext } from "../../common/types/request-context.type";

type PreflightCheckStatus = "passed" | "warn" | "failed";
type PreflightRunStatus = "passed" | "warn" | "failed";
type PreflightRunOrigin =
  | "SCHEDULED_BASELINE"
  | "AUTO_TRIGGER_MUTATION"
  | "AUTO_TRIGGER_DEPLOY_HOOK"
  | "TRANSACTIONAL_GUARDRAIL";
type PreflightWarnHandling = "allow" | "block" | "allow_with_override_reason";
type OperationalHealthStatus = "ok" | "warning" | "degraded" | "down";
type OperationalHealthArea = "dependencies" | "runtime" | "queues" | "operational";

type OperationalReason = {
  code: string;
  area: OperationalHealthArea;
  severity: OperationalHealthStatus;
  summary: string;
  suggestedAction: string;
};

type RuntimeGuardrailIssue = {
  code:
    | "provider_config_missing"
    | "provider_config_invalid"
    | "internal_token_missing"
    | "internal_token_invalid"
    | "mock_mode_forbidden"
    | "runtime_policy_violation";
  field: string;
  message: string;
};

type PreflightCheckResult = {
  checkKey: string;
  label: string;
  status: PreflightCheckStatus;
  details?: string;
  observedAt: string;
};

type RuntimeHealthRecord = {
  service: "api" | "worker" | "scheduler";
  status: "online" | "stale" | "unknown";
  lastSeenAt: string | null;
  staleAfterMs: number;
};

type LlmExecutionHealthSnapshot = {
  status: "ok" | "degraded";
  queueDepth: number;
  waiting: number;
  active: number;
  delayed: number;
  retryableBacklog: number;
  terminalFailuresInWindow: number;
  circuitState: "CLOSED" | "OPEN" | "HALF_OPEN";
  circuitFailureCount: number;
  details: string;
  observedAt: string;
};

type LlmControlPlaneHealthSnapshot = {
  status: "ok" | "degraded";
  runtimeSettingsPresent: boolean;
  enabled: boolean;
  mode: string | null;
  laneRoutingEnabled: boolean;
  effectiveModelByLane: {
    ASSIST_RESEARCH: string;
    COMPOSITION: string;
  };
  allowedModes: Array<"mock" | "live" | "disabled">;
  policyCompliant: boolean;
  productionLiveCompliant: boolean;
  wiringReady: boolean;
  liveRequired: boolean;
  mockOverrideActive: boolean;
  mockOverrideReason: string | null;
  violations: string[];
  killSwitchEnabled: boolean;
  details: string;
  observedAt: string;
};

type LlmRoutingLane = "ASSIST_RESEARCH" | "COMPOSITION";

type LlmLaneRuntimeTelemetry = {
  llmLane: LlmRoutingLane;
  effectiveModel: string;
  effectiveProvider: string;
  effectiveMode: string;
  latencyMs: number | null;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  fallbackUsed: boolean;
  reviewRequired: boolean;
  sampleSize: number;
  trendWindowDays: number;
  fallbackRate: number;
};

type LlmLaneEvaluationSnapshot = {
  status: "ok" | "degraded";
  details: string;
  observedAt: string;
  assist: {
    evaluationCriteria: {
      candidatePrecisionAfterReview: number;
      provenanceCompletenessRate: number;
      reviewRequiredRate: number;
      overrideRate: number;
      duplicateOrMismatchRate: number;
      latencyPerRunMs: number | null;
      costPerAcceptedRunUsd: number | null;
    };
    telemetry: LlmLaneRuntimeTelemetry;
  };
  composition: {
    evaluationCriteria: {
      copyAcceptancePassRate: number;
      structuredOutputValidityRate: number;
      deterministicFallbackRate: number;
      latencyPerRequestMs: number | null;
      tokenPerMessage: number | null;
      costPerMessageUsd: number | null;
      operatorRevisionFrequency: number;
    };
    telemetry: LlmLaneRuntimeTelemetry;
  };
};

type WeeklyReportHealthSnapshot = {
  status: "ok" | "degraded";
  queueDepth: number;
  waiting: number;
  active: number;
  delayed: number;
  oldestUnprocessedAgeMs: number | null;
  oldestUnprocessedAgeState: "none" | "active" | "stale" | "unavailable";
  lastScheduledSuccessAt: string | null;
  lastScheduledFailureAt: string | null;
  mostRecentFailureSummary: string | null;
  staleWindowDetected: boolean;
  staleThresholdHours: number;
  details: string;
  observedAt: string;
};

type SendingIdentityDnsHealthSnapshot = {
  status: "ok" | "degraded";
  reasonCodes: string[];
  failedVerificationCount: number;
  staleVerificationCount: number;
  authMisconfiguredCount: number;
  activationBlockedCount: number;
  repeatedProvisioningFailureCount: number;
  sendgridUnconfiguredCount: number;
  sendgridAuthPendingCount: number;
  sendgridAuthFailedCount: number;
  sendgridSyncStaleCount: number;
  sendgridActivationBlockedCount: number;
  sendgridProviderMismatchCount: number;
  observedAt: string;
};

type LlmPreflightEnvShape = ReturnType<typeof loadAppEnv> & {
  LLM_MODE: "mock" | "live" | "disabled";
  LLM_ENABLED: boolean;
  LLM_MODEL_ROUTING_ENABLED: boolean;
  LLM_ASSIST_PRIMARY_MODEL: string;
  LLM_COMPOSITION_PRIMARY_MODEL: string;
  LLM_ASSIST_MAX_COST_USD_PER_RUN: number;
  LLM_COMPOSITION_MAX_COST_USD_PER_RUN: number;
  LLM_OPENAI_MODEL: string;
  LLM_OPENAI_TIMEOUT_MS: number;
  LLM_OPENAI_API_KEY?: string;
  LLM_EXECUTION_MAX_QUEUE_DEPTH: number;
  LLM_EXECUTION_MAX_ATTEMPTS: number;
  LLM_CIRCUIT_BREAKER_ENABLED: boolean;
  LLM_CIRCUIT_BREAKER_FAILURE_THRESHOLD: number;
  LLM_CIRCUIT_BREAKER_WINDOW_MS: number;
  LLM_CIRCUIT_BREAKER_OPEN_MS: number;
  OUTBOUND_COMPOSITION_QUEUE_ENABLED: boolean;
  WEEKLY_REPORT_STALE_THRESHOLD_HOURS: number;
  PREFLIGHT_STALE_THRESHOLD_HOURS: number;
};

@Injectable()
export class SystemOperationsService implements OnModuleInit, OnModuleDestroy {
  private readonly env = loadAppEnv() as LlmPreflightEnvShape;
  private readonly logger = new Logger(SystemOperationsService.name);
  private readonly runtimeStaleAfterMs = 15 * 60 * 1000;
  private readonly weeklyBacklogSourceFreshnessMs = 6 * 60 * 60 * 1000;
  private readonly weeklyBacklogLookbackMs = 14 * 24 * 60 * 60 * 1000;
  private baselineIntervalHandle: NodeJS.Timeout | null = null;
  private preflightRunning = false;
  private readonly preflightGatePolicy = {
    blockOnFailed: true,
    warnHandling: "allow" as PreflightWarnHandling,
    maxAgeSecondsForGuardrailUse: 120,
    cooldownSecondsByOrigin: {
      SCHEDULED_BASELINE: 15 * 60,
      AUTO_TRIGGER_MUTATION: 60,
      AUTO_TRIGGER_DEPLOY_HOOK: 60,
      TRANSACTIONAL_GUARDRAIL: 10
    } as Record<PreflightRunOrigin, number>
  };
  private readonly lastRunByOrigin = new Map<PreflightRunOrigin, number>();
  private readonly llmAssistQueue = new Queue(QUEUE_NAMES.INGESTION_LLM_ASSIST, {
    connection: {
      url: this.env.REDIS_URL
    }
  });
  private readonly weeklyReportQueue = new Queue(QUEUE_NAMES.GENERATE_WEEKLY_REPORT, {
    connection: {
      url: this.env.REDIS_URL
    }
  });
  private readonly outboundCompositionQueue = new Queue(QUEUE_NAMES.OUTBOUND_COMPOSITION, {
    connection: {
      url: this.env.REDIS_URL
    }
  });

  constructor(
    private readonly prismaService: PrismaService,
    private readonly eventLedgerService: EventLedgerService
  ) {}

  onModuleInit() {
    const every30MinMs = 30 * 60 * 1000;
    this.baselineIntervalHandle = setInterval(() => {
      void this.runScheduledBaselinePreflight();
    }, every30MinMs);
  }

  onModuleDestroy() {
    if (this.baselineIntervalHandle) {
      clearInterval(this.baselineIntervalHandle);
      this.baselineIntervalHandle = null;
    }
  }

  private async runScheduledBaselinePreflight() {
    await this.runPreflightWithOrigin(
      {
        principalId: "system:scheduler",
        principalEmail: null as unknown as string,
        principalType: "operator",
        role: "SYSTEM",
        requestedFromSurface: "unknown"
      },
      "SCHEDULED_BASELINE"
    );
  }

  async runPreflightWithOrigin(context: TenantRequestContext, origin: PreflightRunOrigin) {
    const now = Date.now();
    const cooldownMs = this.preflightGatePolicy.cooldownSecondsByOrigin[origin] * 1000;
    const last = this.lastRunByOrigin.get(origin) ?? 0;
    if (now - last < cooldownMs) {
      return {
        skipped: true,
        reason: "cooldown_active",
        origin
      } as const;
    }
    if (this.preflightRunning) {
      return {
        skipped: true,
        reason: "run_in_progress",
        origin
      } as const;
    }
    this.preflightRunning = true;
    this.lastRunByOrigin.set(origin, now);
    try {
      return await this.runPreflight(context, origin);
    } finally {
      this.preflightRunning = false;
    }
  }

  async assertPreflightGate(input: {
    context: TenantRequestContext;
    actionKey: string;
    entityId?: string;
    warnHandling?: PreflightWarnHandling;
  }) {
    const gateRun = await this.runPreflightWithOrigin(input.context, "TRANSACTIONAL_GUARDRAIL");
    if ("skipped" in gateRun) {
      return;
    }
    const warnHandling = input.warnHandling ?? this.preflightGatePolicy.warnHandling;
    const failedChecks = gateRun.checks.filter((check) => check.status === "failed");
    const warnedChecks = gateRun.checks.filter((check) => check.status === "warn");
    const blockedByWarn = warnHandling === "block" && warnedChecks.length > 0;
    const blocked = (this.preflightGatePolicy.blockOnFailed && failedChecks.length > 0) || blockedByWarn;
    if (blocked) {
      const reasonCodes = [...failedChecks.map((row) => row.checkKey), ...warnedChecks.map((row) => row.checkKey)].slice(0, 10);
      const error = new Error("preflight_guardrail_blocked");
      (error as any).code = "preflight_guardrail_blocked";
      (error as any).runId = gateRun.runId;
      (error as any).status = gateRun.status;
      (error as any).reasonCodes = reasonCodes;
      (error as any).actionKey = input.actionKey;
      (error as any).entityId = input.entityId ?? null;
      throw error;
    }
  }

  async getPublicHealthSnapshot() {
    const dependencies = await this.safeCollect(
      "public_health_dependencies",
      () => this.collectDependencyChecks(),
      {
        database: { ok: false, observedAt: new Date().toISOString(), details: "health_collection_failed" },
        redis: { ok: false, observedAt: new Date().toISOString(), details: "health_collection_failed" },
        objectStorage: { ok: false, observedAt: new Date().toISOString(), details: "health_collection_failed" }
      }
    );
    const acceptingTraffic = dependencies.database.ok && dependencies.redis.ok;

    return {
      status: acceptingTraffic ? "ok" : "degraded",
      service: "api",
      checkedAt: new Date().toISOString(),
      readiness: {
        acceptingTraffic,
        databaseReachable: dependencies.database.ok,
        redisReachable: dependencies.redis.ok
      }
    };
  }

  private evaluateRuntimeGuardrailsForApi(): RuntimeGuardrailIssue[] {
    const issues: RuntimeGuardrailIssue[] = [];
    const strict = this.env.APP_ENV === "staging" || this.env.APP_ENV === "production";

    const allowMockDelivery =
      this.env.APP_ENV === "local" && (this.env as Record<string, unknown>).ALLOW_MOCK_EMAIL_DELIVERY === true;
    const allowDevInternalTokens = (this.env as Record<string, unknown>).ALLOW_DEV_INTERNAL_TOKENS === true;
    const allowMockLlmRuntime = (this.env as Record<string, unknown>).ALLOW_MOCK_LLM_RUNTIME === true;

    if (strict && allowMockLlmRuntime) {
      issues.push({
        code: "runtime_policy_violation",
        field: "ALLOW_MOCK_LLM_RUNTIME",
        message: "Global mock LLM runtime override is forbidden in staging/production."
      });
    }

    const assistPolicy = evaluateLlmModePolicy({ env: this.env, domain: "assist", mode: this.env.LLM_MODE });
    const compositionPolicy = evaluateLlmModePolicy({ env: this.env, domain: "composition", mode: this.env.LLM_MODE });

    if (!assistPolicy.policyCompliant) {
      issues.push({
        code: "runtime_policy_violation",
        field: "LLM_MODE",
        message: `Assist domain policy violation (${assistPolicy.violations.join(",")})`
      });
    }
    if (!compositionPolicy.policyCompliant) {
      issues.push({
        code: "runtime_policy_violation",
        field: "LLM_MODE",
        message: `Composition domain policy violation (${compositionPolicy.violations.join(",")})`
      });
    }

    if (strict && allowDevInternalTokens) {
      issues.push({
        code: "runtime_policy_violation",
        field: "ALLOW_DEV_INTERNAL_TOKENS",
        message: "Dev internal token override is forbidden in staging/production."
      });
    }

    const tokenChecks: Array<{ key: string; value: string }> = [
      { key: "LLM_EXECUTION_INTERNAL_TOKEN", value: this.env.LLM_EXECUTION_INTERNAL_TOKEN },
      {
        key: "OUTBOUND_COMPOSITION_INTERNAL_TOKEN",
        value: String((this.env as Record<string, unknown>).OUTBOUND_COMPOSITION_INTERNAL_TOKEN ?? "")
      },
      {
        key: "WEEKLY_REPORT_INTERNAL_TOKEN",
        value: String((this.env as Record<string, unknown>).WEEKLY_REPORT_INTERNAL_TOKEN ?? "")
      }
    ];

    for (const token of tokenChecks) {
      const trimmed = token.value.trim();
      if (!trimmed) {
        issues.push({
          code: "internal_token_missing",
          field: token.key,
          message: `${token.key} is missing.`
        });
        continue;
      }
      const devLike = trimmed.toLowerCase().startsWith("dev-") || trimmed.toLowerCase().startsWith("dev_");
      if (devLike && (strict || !allowDevInternalTokens)) {
        issues.push({
          code: "internal_token_invalid",
          field: token.key,
          message: `${token.key} uses a dev-like token in a restricted environment.`
        });
      }
    }

    const sendgridKey = this.env.SENDGRID_API_KEY?.trim();
    if (!sendgridKey && !allowMockDelivery) {
      issues.push({
        code: "provider_config_missing",
        field: "SENDGRID_API_KEY",
        message: "SENDGRID_API_KEY is required unless local mock delivery is enabled."
      });
    }
    if (sendgridKey && !sendgridKey.startsWith("SG.")) {
      issues.push({
        code: "provider_config_invalid",
        field: "SENDGRID_API_KEY",
        message: "SENDGRID_API_KEY format is invalid."
      });
    }
    if (sendgridKey?.startsWith("SG.TEST") && !allowMockDelivery) {
      issues.push({
        code: "mock_mode_forbidden",
        field: "SENDGRID_API_KEY",
        message: "SG.TEST key is forbidden unless local mock delivery is explicitly enabled."
      });
    }

    return issues;
  }

  async getHealthSnapshot() {
    const dependencies = await this.safeCollect(
      "dependencies",
      () => this.collectDependencyChecks(),
      {
        database: { ok: false, observedAt: new Date().toISOString(), details: "health_collection_failed" },
        redis: { ok: false, observedAt: new Date().toISOString(), details: "health_collection_failed" },
        objectStorage: { ok: false, observedAt: new Date().toISOString(), details: "health_collection_failed" }
      }
    );
    const runtimes = await this.safeCollect(
      "runtime",
      () => this.collectRuntimeHealth(),
      {
        api: {
          service: "api",
          status: "online",
          lastSeenAt: new Date().toISOString(),
          staleAfterMs: this.runtimeStaleAfterMs
        },
        worker: {
          service: "worker",
          status: "unknown",
          lastSeenAt: null,
          staleAfterMs: this.runtimeStaleAfterMs
        },
        scheduler: {
          service: "scheduler",
          status: "unknown",
          lastSeenAt: null,
          staleAfterMs: this.runtimeStaleAfterMs
        }
      }
    );
    const llmExecution = await this.safeCollect(
      "llm_execution",
      () => this.collectLlmExecutionHealth(),
      {
        status: "degraded",
        queueDepth: 0,
        waiting: 0,
        active: 0,
        delayed: 0,
        retryableBacklog: 0,
        terminalFailuresInWindow: 0,
        circuitState: "CLOSED",
        circuitFailureCount: 0,
        details: "health_collection_failed",
        observedAt: new Date().toISOString()
      }
    );
    const llmControlPlane = await this.safeCollect(
      "llm_control_plane",
      () => this.collectLlmControlPlaneHealth(),
      {
        status: "degraded",
        runtimeSettingsPresent: false,
        enabled: false,
        mode: null,
        laneRoutingEnabled: this.env.LLM_MODEL_ROUTING_ENABLED,
        effectiveModelByLane: {
          ASSIST_RESEARCH: this.env.LLM_MODEL_ROUTING_ENABLED ? this.env.LLM_ASSIST_PRIMARY_MODEL : this.env.LLM_OPENAI_MODEL,
          COMPOSITION: this.env.LLM_MODEL_ROUTING_ENABLED ? this.env.LLM_COMPOSITION_PRIMARY_MODEL : this.env.LLM_OPENAI_MODEL
        },
        allowedModes: [],
        policyCompliant: false,
        productionLiveCompliant: false,
        wiringReady: false,
        liveRequired: this.env.APP_ENV === "production",
        mockOverrideActive: false,
        mockOverrideReason: null,
        violations: ["health_collection_failed"],
        killSwitchEnabled: false,
        details: "health_collection_failed",
        observedAt: new Date().toISOString()
      }
    );
    const llmLaneEvaluation = await this.safeCollect(
      "llm_lane_evaluation",
      () => this.collectLlmLaneEvaluation(),
      {
        status: "degraded",
        details: "health_collection_failed",
        observedAt: new Date().toISOString(),
        assist: {
          evaluationCriteria: {
            candidatePrecisionAfterReview: 0,
            provenanceCompletenessRate: 0,
            reviewRequiredRate: 0,
            overrideRate: 0,
            duplicateOrMismatchRate: 0,
            latencyPerRunMs: null,
            costPerAcceptedRunUsd: null
          },
          telemetry: {
            llmLane: "ASSIST_RESEARCH",
            effectiveModel: this.env.LLM_MODEL_ROUTING_ENABLED ? this.env.LLM_ASSIST_PRIMARY_MODEL : this.env.LLM_OPENAI_MODEL,
            effectiveProvider: "openai",
            effectiveMode: this.env.LLM_MODE,
            latencyMs: null,
            inputTokens: 0,
            outputTokens: 0,
            estimatedCostUsd: 0,
            fallbackUsed: false,
            reviewRequired: false,
            sampleSize: 0,
            trendWindowDays: 7,
            fallbackRate: 0
          }
        },
        composition: {
          evaluationCriteria: {
            copyAcceptancePassRate: 0,
            structuredOutputValidityRate: 0,
            deterministicFallbackRate: 0,
            latencyPerRequestMs: null,
            tokenPerMessage: null,
            costPerMessageUsd: null,
            operatorRevisionFrequency: 0
          },
          telemetry: {
            llmLane: "COMPOSITION",
            effectiveModel: this.env.LLM_MODEL_ROUTING_ENABLED ? this.env.LLM_COMPOSITION_PRIMARY_MODEL : this.env.LLM_OPENAI_MODEL,
            effectiveProvider: "openai",
            effectiveMode: this.env.LLM_MODE,
            latencyMs: null,
            inputTokens: 0,
            outputTokens: 0,
            estimatedCostUsd: 0,
            fallbackUsed: false,
            reviewRequired: false,
            sampleSize: 0,
            trendWindowDays: 7,
            fallbackRate: 0
          }
        }
      }
    );
    const weeklyReports = await this.safeCollect(
      "weekly_reports",
      () => this.collectWeeklyReportHealth(),
      {
        status: "degraded",
        queueDepth: 0,
        waiting: 0,
        active: 0,
        delayed: 0,
        oldestUnprocessedAgeMs: null,
        oldestUnprocessedAgeState: "unavailable",
        lastScheduledSuccessAt: null,
        lastScheduledFailureAt: null,
        mostRecentFailureSummary: "health_collection_failed",
        staleWindowDetected: true,
        staleThresholdHours: this.env.WEEKLY_REPORT_STALE_THRESHOLD_HOURS,
        details: "health_collection_failed",
        observedAt: new Date().toISOString()
      }
    );
    const preflightFreshness = await this.safeCollect(
      "preflight_freshness",
      () => this.getPreflightFreshness(),
      {
        status: "warn",
        stale: true,
        baselineFreshness: {
          status: "warn",
          stale: true
        },
        guardrailFreshness: {
          status: "warn",
          stale: true
        },
        thresholdHours: this.env.PREFLIGHT_STALE_THRESHOLD_HOURS,
        latestCompletedAt: null,
        latestRunId: null,
        details: "health_collection_failed"
      }
    );
    const sendingIdentityDns = await this.safeCollect(
      "sending_identity_dns",
      () => this.collectSendingIdentityDnsHealth(),
      {
        status: "degraded",
        reasonCodes: ["dns_health_collection_failed"],
        failedVerificationCount: 0,
        staleVerificationCount: 0,
        authMisconfiguredCount: 0,
        activationBlockedCount: 0,
        repeatedProvisioningFailureCount: 0,
        sendgridUnconfiguredCount: 0,
        sendgridAuthPendingCount: 0,
        sendgridAuthFailedCount: 0,
        sendgridSyncStaleCount: 0,
        sendgridActivationBlockedCount: 0,
        sendgridProviderMismatchCount: 0,
        observedAt: new Date().toISOString()
      }
    );

    const checkedAt = new Date().toISOString();
    const latestTimelineEvent = await this.prismaService.client.eventLedgerEntry.findFirst({
      orderBy: [{ timestamp: "desc" }, { createdAt: "desc" }],
      select: { timestamp: true }
    });

    const reasonSet = new Map<string, OperationalReason>();
    const addReason = (reason: OperationalReason) => {
      reasonSet.set(reason.code, reason);
    };

    const dependencyStatus = this.aggregateStatus([
      dependencies.database.ok ? "ok" : "down",
      dependencies.redis.ok ? "ok" : "down",
      dependencies.objectStorage.ok ? "ok" : "degraded"
    ]);
    if (!dependencies.database.ok) {
      addReason({
        code: "database_unreachable",
        area: "dependencies",
        severity: "down",
        summary: "Database check failed.",
        suggestedAction: "Verify DATABASE_URL and database availability before proceeding with operations."
      });
    }
    if (!dependencies.redis.ok) {
      addReason({
        code: "redis_unreachable",
        area: "dependencies",
        severity: "down",
        summary: "Redis check failed.",
        suggestedAction: "Verify REDIS_URL and Redis runtime; pause enqueue-heavy operations until recovered."
      });
    }
    if (!dependencies.objectStorage.ok) {
      addReason({
        code: "object_storage_unreachable",
        area: "dependencies",
        severity: "degraded",
        summary: "Object storage endpoint is not reachable.",
        suggestedAction: "Verify S3 endpoint/bucket/network path and delay export/report workflows if needed."
      });
    }

    const workerStatus = runtimes.worker.status === "online" ? "ok" : runtimes.worker.status === "stale" ? "warning" : "degraded";
    const schedulerStatus =
      runtimes.scheduler.status === "online" ? "ok" : runtimes.scheduler.status === "stale" ? "warning" : "degraded";
    const runtimeStatus = this.aggregateStatus(["ok", workerStatus, schedulerStatus]);
    if (runtimes.worker.status !== "online") {
      addReason({
        code: "worker_heartbeat_stale",
        area: "runtime",
        severity: runtimes.worker.status === "stale" ? "warning" : "degraded",
        summary:
          runtimes.worker.status === "stale"
            ? "Worker heartbeat is stale."
            : "Worker heartbeat has not been observed.",
        suggestedAction: "Check worker process health and resume worker runtime before trusting async execution."
      });
    }
    if (runtimes.scheduler.status !== "online") {
      addReason({
        code: "scheduler_heartbeat_stale",
        area: "runtime",
        severity: runtimes.scheduler.status === "stale" ? "warning" : "degraded",
        summary:
          runtimes.scheduler.status === "stale"
            ? "Scheduler heartbeat is stale."
            : "Scheduler heartbeat has not been observed.",
        suggestedAction: "Check scheduler process and cron execution loop before relying on scheduled automation."
      });
    }

    const queueWarnings: string[] = [];
    if (llmExecution.queueDepth >= Math.floor(this.env.LLM_EXECUTION_MAX_QUEUE_DEPTH * 0.9)) {
      queueWarnings.push("llm_queue_pressure_high");
      addReason({
        code: "llm_queue_pressure_high",
        area: "queues",
        severity: "degraded",
        summary: "LLM queue depth is near configured maximum.",
        suggestedAction: "Reduce intake or increase worker throughput before queue saturation."
      });
    }
    if ((weeklyReports.oldestUnprocessedAgeMs ?? 0) > 6 * 60 * 60 * 1000 || weeklyReports.queueDepth > 200) {
      queueWarnings.push("weekly_report_backlog_high");
      addReason({
        code: "weekly_report_backlog_high",
        area: "queues",
        severity: "degraded",
        summary: "Weekly report backlog is elevated.",
        suggestedAction: "Check weekly-report worker health and backlog drain behavior before closeout operations."
      });
    }
    if (
      weeklyReports.queueDepth > 0 &&
      (weeklyReports.oldestUnprocessedAgeState === "stale" || weeklyReports.oldestUnprocessedAgeState === "unavailable")
    ) {
      queueWarnings.push("weekly_report_backlog_age_unknown");
      addReason({
        code: "weekly_report_backlog_age_unknown",
        area: "queues",
        severity: "warning",
        summary: "Weekly report backlog age source is stale or unavailable.",
        suggestedAction: "Refresh backlog telemetry source and confirm oldest pending weekly-report age before rollout decisions."
      });
    }
    const queueStatus = this.aggregateStatus([
      llmExecution.status === "ok" ? "ok" : "degraded",
      weeklyReports.status === "ok" ? "ok" : "degraded",
      queueWarnings.length > 0 ? "degraded" : "ok"
    ]);

    const sendgridConfigured = Boolean(this.env.SENDGRID_API_KEY && this.env.SENDGRID_API_KEY.trim().length > 0);
    const runtimeGuardrailIssues = this.evaluateRuntimeGuardrailsForApi();
    const assistPolicy = evaluateLlmModePolicy({ env: this.env, domain: "assist", mode: this.env.LLM_MODE });
    const compositionPolicy = evaluateLlmModePolicy({ env: this.env, domain: "composition", mode: this.env.LLM_MODE });
    const timelineRecentEventsAvailable = Boolean(latestTimelineEvent?.timestamp);
    const timelineRecentEventAt = latestTimelineEvent?.timestamp.toISOString() ?? null;
    const operationalStatus = this.aggregateStatus([
      preflightFreshness.stale ? "warning" : "ok",
      timelineRecentEventsAvailable ? "ok" : "warning",
      sendgridConfigured ? "ok" : "warning",
      runtimeGuardrailIssues.length > 0 ? "degraded" : "ok",
      !assistPolicy.policyCompliant || !compositionPolicy.policyCompliant ? "degraded" : "ok",
      !assistPolicy.productionLiveCompliant || !compositionPolicy.productionLiveCompliant ? "warning" : "ok"
    ]);
    if (preflightFreshness.stale) {
      addReason({
        code: "preflight_baseline_stale",
        area: "operational",
        severity: "warning",
        summary: "Latest preflight run is stale.",
        suggestedAction: "Automated preflight baseline is stale; verify scheduler + trigger policy health and review latest guardrail-linked preflight evidence."
      });
    }
    if (!timelineRecentEventsAvailable) {
      addReason({
        code: "timeline_recent_events_missing",
        area: "operational",
        severity: "warning",
        summary: "No recent timeline events are available.",
        suggestedAction: "Verify event ledger writes from API/worker/scheduler and escalate if event flow is interrupted."
      });
    }
    if (!sendgridConfigured) {
      addReason({
        code: "sendgrid_config_missing",
        area: "operational",
        severity: "warning",
        summary: "SendGrid API key is not configured.",
        suggestedAction: "Configure SENDGRID_API_KEY before enabling outbound mail-dependent workflows."
      });
    }
    for (const issue of runtimeGuardrailIssues) {
      addReason({
        code: issue.code,
        area: "operational",
        severity: issue.code === "runtime_policy_violation" || issue.code === "mock_mode_forbidden" ? "down" : "degraded",
        summary: issue.message,
        suggestedAction: `Fix ${issue.field} and restart API/worker with strict runtime policy-compliant settings.`
      });
    }
    if (!assistPolicy.productionLiveCompliant) {
      addReason({
        code: "assist_not_production_live_compliant",
        area: "operational",
        severity: "warning",
        summary: assistPolicy.summary,
        suggestedAction: "Switch assist domain to live mode for production-live posture, or keep explicit emergency override documented."
      });
    }
    if (!compositionPolicy.productionLiveCompliant) {
      addReason({
        code: "composition_not_production_live_compliant",
        area: "operational",
        severity: "warning",
        summary: compositionPolicy.summary,
        suggestedAction: "Switch composition domain to live mode for production-live posture, or keep explicit emergency override documented."
      });
    }
    if (llmLaneEvaluation.assist.evaluationCriteria.reviewRequiredRate >= 0.5) {
      addReason({
        code: "assist_review_required_rate_high",
        area: "operational",
        severity: "warning",
        summary: "Assist lane review-required rate is elevated.",
        suggestedAction: "Review assist lane precision and provenance signals before increasing assist throughput."
      });
    }
    if (llmLaneEvaluation.composition.evaluationCriteria.deterministicFallbackRate >= 0.4) {
      addReason({
        code: "composition_deterministic_fallback_rate_high",
        area: "operational",
        severity: "warning",
        summary: "Composition lane deterministic fallback rate is elevated.",
        suggestedAction: "Inspect composition provider failures and structured-output validity drift before scaling send volume."
      });
    }
    if (sendingIdentityDns.reasonCodes.includes("dns_identity_verification_failure")) {
      addReason({
        code: "dns_identity_verification_failure",
        area: "operational",
        severity: "degraded",
        summary: "One or more sending identities have failed or partial DNS verification runs.",
        suggestedAction: "Review sending identity DNS check runs, inspect evidence, and remediate failed SPF/DKIM/DMARC records."
      });
    }
    if (sendingIdentityDns.reasonCodes.includes("dns_verification_stale")) {
      addReason({
        code: "dns_verification_stale",
        area: "operational",
        severity: "warning",
        summary: "Sending identity DNS verification evidence is stale.",
        suggestedAction: "Trigger DNS verification refresh and confirm latest record checks were captured in event timeline evidence."
      });
    }
    if (sendingIdentityDns.reasonCodes.includes("dns_auth_misconfigured")) {
      addReason({
        code: "dns_auth_misconfigured",
        area: "operational",
        severity: "degraded",
        summary: "Sending identity domain authentication is not fully configured.",
        suggestedAction: "Resolve SPF/DKIM/DMARC misconfiguration before permitting activation or increasing send volume."
      });
    }
    if (sendingIdentityDns.reasonCodes.includes("dns_activation_blocked")) {
      addReason({
        code: "dns_activation_blocked",
        area: "operational",
        severity: "warning",
        summary: "Sending identities are blocked from activation due to DNS or readiness gates.",
        suggestedAction: "Use setup wizard diagnostics and system timeline links to clear readiness blockers or document explicit break-glass override."
      });
    }
    if (sendingIdentityDns.reasonCodes.includes("dns_provisioning_repeated_failures")) {
      addReason({
        code: "dns_provisioning_repeated_failures",
        area: "operational",
        severity: "degraded",
        summary: "Repeated sending identity DNS provisioning failures detected.",
        suggestedAction: "Inspect provider/manual provisioning sessions, resolve provider-side errors, and retry with new idempotency keys after remediation."
      });
    }
    if (sendingIdentityDns.reasonCodes.includes("sendgrid_identity_unconfigured")) {
      addReason({
        code: "sendgrid_identity_unconfigured",
        area: "operational",
        severity: "warning",
        summary: "One or more SendGrid identities are unconfigured.",
        suggestedAction: "Provision or link an existing SendGrid authenticated domain, then run provider sync."
      });
    }
    if (sendingIdentityDns.reasonCodes.includes("sendgrid_identity_auth_pending")) {
      addReason({
        code: "sendgrid_identity_auth_pending",
        area: "operational",
        severity: "warning",
        summary: "One or more SendGrid identities are pending provider verification.",
        suggestedAction: "Complete provider-required DNS records and re-run SendGrid provider sync until VERIFIED."
      });
    }
    if (sendingIdentityDns.reasonCodes.includes("sendgrid_identity_auth_failed")) {
      addReason({
        code: "sendgrid_identity_auth_failed",
        area: "operational",
        severity: "degraded",
        summary: "One or more SendGrid identities failed provider authentication.",
        suggestedAction: "Inspect provider reason codes and drift evidence, remediate, and sync provider state again."
      });
    }
    if (sendingIdentityDns.reasonCodes.includes("sendgrid_identity_sync_stale")) {
      addReason({
        code: "sendgrid_identity_sync_stale",
        area: "operational",
        severity: "warning",
        summary: "SendGrid provider sync status is stale for one or more identities.",
        suggestedAction: "Run provider sync and confirm providerLastCheckedAt is current in timeline evidence."
      });
    }
    if (sendingIdentityDns.reasonCodes.includes("sendgrid_identity_activation_blocked")) {
      addReason({
        code: "sendgrid_identity_activation_blocked",
        area: "operational",
        severity: "warning",
        summary: "SendGrid identities are blocked from activation by provider readiness.",
        suggestedAction: "Resolve provider readiness first; use break-glass only for explicit, documented exceptions."
      });
    }
    if (sendingIdentityDns.reasonCodes.includes("sendgrid_identity_provider_mismatch")) {
      addReason({
        code: "sendgrid_identity_provider_mismatch",
        area: "operational",
        severity: "degraded",
        summary: "SendGrid provider metadata does not match identity provider configuration.",
        suggestedAction: "Reconcile provider label/type alignment and run provider sync to refresh canonical state."
      });
    }

    const summary = {
      dependencies: dependencyStatus,
      runtime: runtimeStatus,
      queues: queueStatus,
      operational: operationalStatus
    } as const;
    const status = this.aggregateStatus(Object.values(summary));
    const reasons = [...reasonSet.values()];

    return {
      status,
      checkedAt,
      service: "api",
      summary,
      reasonCodes: reasons.map((reason) => reason.code),
      reasons,
      dependencies,
      runtime: {
        api: {
          status: "ok",
          alive: true,
          lastHeartbeatAt: runtimes.api.lastSeenAt,
          heartbeatAgeMs: 0,
          staleAfterMs: runtimes.api.staleAfterMs
        },
        worker: {
          status: workerStatus,
          alive: runtimes.worker.status === "online",
          lastHeartbeatAt: runtimes.worker.lastSeenAt,
          heartbeatAgeMs: runtimes.worker.lastSeenAt ? Math.max(0, Date.now() - new Date(runtimes.worker.lastSeenAt).getTime()) : null,
          staleAfterMs: runtimes.worker.staleAfterMs
        },
        scheduler: {
          status: schedulerStatus,
          alive: runtimes.scheduler.status === "online",
          lastHeartbeatAt: runtimes.scheduler.lastSeenAt,
          heartbeatAgeMs: runtimes.scheduler.lastSeenAt
            ? Math.max(0, Date.now() - new Date(runtimes.scheduler.lastSeenAt).getTime())
            : null,
          staleAfterMs: runtimes.scheduler.staleAfterMs
        }
      },
      queues: {
        status: queueStatus,
        llmAssistQueueDepth: llmExecution.queueDepth,
        llmRetryableBacklog: llmExecution.retryableBacklog,
        weeklyReportQueueDepth: weeklyReports.queueDepth,
        oldestWeeklyReportJobAgeMs: weeklyReports.oldestUnprocessedAgeMs,
        oldestWeeklyReportJobAgeState: weeklyReports.oldestUnprocessedAgeState,
        stuckQueueWarnings: queueWarnings
      },
      operational: {
        status: operationalStatus,
        preflightFreshness,
        timelineRecentEventAt,
        timelineRecentEventsAvailable,
        sendgridConfigured,
        llmModePolicy: {
          assist: assistPolicy,
          composition: compositionPolicy
        },
        llmLaneEvaluation,
        llmLaneObservability: {
          status: llmLaneEvaluation.status,
          details: llmLaneEvaluation.details,
          assist: llmLaneEvaluation.assist.telemetry,
          composition: llmLaneEvaluation.composition.telemetry
        },
        sendingIdentityDns,
        runtimeGuardrailIssueCodes: runtimeGuardrailIssues.map((issue) => issue.code),
        lastSuccessfulWeeklyReportAt: weeklyReports.lastScheduledSuccessAt
      },
      runtimes,
      llmExecution,
      llmControlPlane,
      llmLaneEvaluation,
      weeklyReports,
      sendingIdentityDns,
      preflightFreshness,
      checks: {
        database: dependencies.database,
        redis: dependencies.redis,
        objectStorage: dependencies.objectStorage
      },
      timestamp: checkedAt
    };
  }

  async runPreflight(context: TenantRequestContext, origin: PreflightRunOrigin = "TRANSACTIONAL_GUARDRAIL") {
    const runId = this.createRunId();
    const startedAt = new Date().toISOString();

    const baseContext = {
      runId,
      executedByUserId: context.principalId ?? null,
      executedByEmail: context.principalEmail ?? null,
      principalType: context.principalType ?? null,
      role: context.role ?? null,
      requestedFromSurface: context.requestedFromSurface ?? "unknown",
      origin,
      ipAddress: context.ipAddress ?? null,
      userAgent: context.userAgent ?? null,
      environment: this.env.APP_ENV,
      requestId: context.requestId ?? null
    };

    await this.safeWritePreflightEvent(runId, "system.preflight.run_started", {
      ...baseContext,
      startedAt
    });

    try {
      const checks = await this.executePreflightChecks();
      for (const check of checks) {
        await this.safeWritePreflightEvent(runId, "system.preflight.check_completed", {
          runId,
          check
        });
      }

      const status = this.deriveRunStatus(checks);
      const completedAt = new Date().toISOString();

      await this.safeWritePreflightEvent(runId, "system.preflight.run_completed", {
        ...baseContext,
        status,
        origin,
        startedAt,
        completedAt,
        warningCount: checks.filter((check) => check.status === "warn").length,
        failureCount: checks.filter((check) => check.status === "failed").length,
        checks
      });

      return {
        runId,
        status,
        startedAt,
        completedAt,
        checks,
        diagnostics: null
      };
    } catch (error) {
      const completedAt = new Date().toISOString();
      const errorMessage = error instanceof Error ? error.message : String(error);
      const failureCheck: PreflightCheckResult = {
        checkKey: "preflight_execution_runtime",
        label: "Preflight execution runtime",
        status: "failed",
        details: errorMessage,
        observedAt: completedAt
      };
      const checks: PreflightCheckResult[] = [failureCheck];

      this.logger.error(
        JSON.stringify({
          message: "system_preflight_run_failed",
          runId,
          requestId: context.requestId ?? null,
          error: errorMessage
        })
      );

      await this.safeWritePreflightEvent(runId, "system.preflight.check_completed", {
        runId,
        check: failureCheck
      });

      await this.safeWritePreflightEvent(runId, "system.preflight.run_completed", {
        ...baseContext,
        status: "failed",
        origin,
        startedAt,
        completedAt,
        warningCount: 0,
        failureCount: 1,
        checks,
        failureDiagnostics: {
          code: "preflight_execution_runtime_error",
          message: errorMessage
        }
      });

      return {
        runId,
        status: "failed" as const,
        startedAt,
        completedAt,
        checks,
        diagnostics: {
          code: "preflight_execution_runtime_error",
          message: errorMessage
        }
      };
    }
  }

  async getLatestPreflight() {
    const history = await this.getPreflightHistory(1);
    const latest = history[0];
    if (!latest) {
      return null;
    }
    return this.getPreflightDetail(latest.runId);
  }

  async getPreflightFreshness() {
    const latest = await this.getLatestPreflight();
    const thresholdHours = this.env.PREFLIGHT_STALE_THRESHOLD_HOURS;
    const thresholdMs = thresholdHours * 60 * 60 * 1000;
    const completedAt = latest?.completedAt ? new Date(latest.completedAt).getTime() : null;
    const stale = !completedAt || Date.now() - completedAt > thresholdMs;

    return {
      status: stale ? "warn" : "ok",
      stale,
      baselineFreshness: {
        status: stale ? "warn" : "ok",
        stale
      },
      guardrailFreshness: {
        status: stale ? "warn" : "ok",
        stale
      },
      thresholdHours,
      latestCompletedAt: latest?.completedAt ?? null,
      latestRunId: latest?.runId ?? null,
      details: stale
        ? `latest preflight is stale (thresholdHours=${thresholdHours})`
        : `latest preflight within threshold (thresholdHours=${thresholdHours})`
    };
  }

  async getPreflightHistory(limit = 20) {
    const boundedLimit = Math.min(Math.max(limit, 1), 100);
    const runs = await this.prismaService.client.eventLedgerEntry.findMany({
      where: {
        entityType: "system_preflight_run",
        eventType: "system.preflight.run_completed"
      },
      orderBy: [{ timestamp: "desc" }, { createdAt: "desc" }],
      take: boundedLimit,
      select: {
        id: true,
        entityId: true,
        timestamp: true,
        normalizedPayload: true
      }
    });

    return runs.map((entry) => {
      const payload = this.payloadObject(entry.normalizedPayload);
      return {
        eventId: entry.id,
        runId: entry.entityId,
        status: this.readString(payload.status) ?? "failed",
        startedAt: this.readString(payload.startedAt) ?? entry.timestamp.toISOString(),
        completedAt: this.readString(payload.completedAt) ?? entry.timestamp.toISOString(),
        executedByUserId: this.readString(payload.executedByUserId) ?? null,
        executedByEmail: this.readString(payload.executedByEmail) ?? null,
        executedByRole: this.readString(payload.role) ?? null,
        principalType: this.readString(payload.principalType) ?? null,
        requestedFromSurface: this.readString(payload.requestedFromSurface) ?? "unknown",
        requestId: this.readString(payload.requestId) ?? null,
        warningCount: Number(payload.warningCount ?? 0),
        failureCount: Number(payload.failureCount ?? 0),
        checksCount: Array.isArray(payload.checks) ? payload.checks.length : 0
      };
    });
  }

  async getPreflightDetail(runId: string) {
    const events = await this.prismaService.client.eventLedgerEntry.findMany({
      where: {
        entityType: "system_preflight_run",
        entityId: runId,
        eventType: {
          in: ["system.preflight.run_started", "system.preflight.check_completed", "system.preflight.run_completed"]
        }
      },
      orderBy: [{ timestamp: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        eventType: true,
        timestamp: true,
        normalizedPayload: true
      }
    });

    if (!events.length) {
      return null;
    }

    const started = events.find((entry) => entry.eventType === "system.preflight.run_started");
    const completed = [...events].reverse().find((entry) => entry.eventType === "system.preflight.run_completed");

    const checks = events
      .filter((entry) => entry.eventType === "system.preflight.check_completed")
      .map((entry) => this.payloadObject(entry.normalizedPayload).check)
      .filter((check): check is PreflightCheckResult => this.isCheckResult(check));

    const completionPayload = this.payloadObject(completed?.normalizedPayload);

    return {
      runId,
      status: (this.readString(completionPayload.status) ?? this.deriveRunStatus(checks)) as PreflightRunStatus,
      startedAt: started?.timestamp.toISOString() ?? null,
      completedAt: completed?.timestamp.toISOString() ?? null,
      executedByUserId: this.readString(completionPayload.executedByUserId) ?? null,
      executedByEmail: this.readString(completionPayload.executedByEmail) ?? null,
      executedByRole: this.readString(completionPayload.role) ?? null,
      principalType: this.readString(completionPayload.principalType) ?? null,
      requestedFromSurface: this.readString(completionPayload.requestedFromSurface) ?? "unknown",
      warningCount: Number(completionPayload.warningCount ?? checks.filter((check) => check.status === "warn").length),
      failureCount: Number(completionPayload.failureCount ?? checks.filter((check) => check.status === "failed").length),
      requestId: this.readString(completionPayload.requestId) ?? null,
      checks,
      evidence: events.map((entry) => ({
        eventId: entry.id,
        eventType: entry.eventType,
        timestamp: entry.timestamp.toISOString(),
        normalizedPayload: entry.normalizedPayload
      }))
    };
  }

  private async executePreflightChecks(): Promise<PreflightCheckResult[]> {
    const dependencyChecks = await this.collectDependencyChecks();
    const runtimeChecks = await this.collectRuntimeHealth();
    const llmProviderReadiness = this.collectLlmProviderReadiness();
    const llmExecutionHealth = await this.collectLlmExecutionHealth();
    const llmControlPlaneHealth = await this.collectLlmControlPlaneHealth();
    const weeklyReportHealth = await this.collectWeeklyReportHealth();
    const composerChecks = await this.collectComposerPreflightChecks();
    const runtimeGuardrailIssues = this.evaluateRuntimeGuardrailsForApi();

    const checks: PreflightCheckResult[] = [
      {
        checkKey: "database_connectivity",
        label: "Database connectivity",
        status: dependencyChecks.database.ok ? "passed" : "failed",
        details: dependencyChecks.database.details,
        observedAt: dependencyChecks.database.observedAt
      },
      {
        checkKey: "redis_connectivity",
        label: "Redis connectivity",
        status: dependencyChecks.redis.ok ? "passed" : "failed",
        details: dependencyChecks.redis.details,
        observedAt: dependencyChecks.redis.observedAt
      },
      {
        checkKey: "object_storage_reachability",
        label: "Object storage reachability",
        status: dependencyChecks.objectStorage.ok ? "passed" : "warn",
        details: dependencyChecks.objectStorage.details,
        observedAt: dependencyChecks.objectStorage.observedAt
      },
      {
        checkKey: "runtime_api_last_seen",
        label: "API runtime last seen",
        status: "passed",
        details: `api heartbeat observed at ${runtimeChecks.api.lastSeenAt ?? "now"}`,
        observedAt: new Date().toISOString()
      },
      {
        checkKey: "runtime_worker_last_seen",
        label: "Worker runtime last seen",
        status: runtimeChecks.worker.status === "online" ? "passed" : "warn",
        details:
          runtimeChecks.worker.lastSeenAt
            ? `worker last heartbeat at ${runtimeChecks.worker.lastSeenAt}`
            : "worker heartbeat not observed yet",
        observedAt: new Date().toISOString()
      },
      {
        checkKey: "runtime_scheduler_last_seen",
        label: "Scheduler runtime last seen",
        status: runtimeChecks.scheduler.status === "online" ? "passed" : "warn",
        details:
          runtimeChecks.scheduler.lastSeenAt
            ? `scheduler last heartbeat at ${runtimeChecks.scheduler.lastSeenAt}`
            : "scheduler heartbeat not observed yet",
        observedAt: new Date().toISOString()
      },
      {
        checkKey: "runtime_environment_guardrails",
        label: "Runtime environment guardrails",
        status: runtimeGuardrailIssues.length > 0 ? "failed" : "passed",
        details:
          runtimeGuardrailIssues.length > 0
            ? runtimeGuardrailIssues.map((issue) => `${issue.code}:${issue.field}`).join(",")
            : "runtime guardrails satisfied",
        observedAt: new Date().toISOString()
      },
      {
        checkKey: "llm_provider_readiness",
        label: "LLM provider readiness",
        status: llmProviderReadiness.ok ? "passed" : "warn",
        details: llmProviderReadiness.details,
        observedAt: new Date().toISOString()
      },
      {
        checkKey: "llm_execution_subsystem",
        label: "LLM execution subsystem readiness",
        status: llmExecutionHealth.status === "ok" ? "passed" : "warn",
        details: llmExecutionHealth.details,
        observedAt: llmExecutionHealth.observedAt
      },
      {
        checkKey: "llm_control_plane_runtime",
        label: "LLM control-plane runtime settings",
        status: llmControlPlaneHealth.status === "ok" ? "passed" : "warn",
        details: llmControlPlaneHealth.details,
        observedAt: llmControlPlaneHealth.observedAt
      },
      {
        checkKey: "weekly_report_async_path",
        label: "Weekly report async worker path",
        status: weeklyReportHealth.status === "ok" ? "passed" : "warn",
        details: weeklyReportHealth.details,
        observedAt: weeklyReportHealth.observedAt
      },
      ...composerChecks
    ];

    return checks;
  }

  private collectLlmProviderReadiness(domain: "assist" | "composition" = "assist"): {
    ok: boolean;
    details: string;
    policyCompliant: boolean;
    productionLiveCompliant: boolean;
  } {
    const mode = this.env.LLM_MODE;
    const enabled = this.env.LLM_ENABLED;
    const model = (
      this.env.LLM_MODEL_ROUTING_ENABLED
        ? domain === "assist"
          ? this.env.LLM_ASSIST_PRIMARY_MODEL
          : this.env.LLM_COMPOSITION_PRIMARY_MODEL
        : this.env.LLM_OPENAI_MODEL
    )?.trim();
    const timeoutMs = this.env.LLM_OPENAI_TIMEOUT_MS;
    const policy = evaluateLlmModePolicy({ env: this.env, domain, mode });

    if (!policy.policyCompliant) {
      return {
        ok: false,
        policyCompliant: false,
        productionLiveCompliant: policy.productionLiveCompliant,
        details: `${policy.summary}; violations=${policy.violations.join(",")}`
      };
    }

    if (!enabled || mode === "disabled") {
      return {
        ok: !policy.liveRequired,
        policyCompliant: policy.policyCompliant,
        productionLiveCompliant: policy.productionLiveCompliant,
        details: `llm disabled (mode=${mode}, enabled=${String(enabled)}); ${policy.summary}`
      };
    }

    if (mode === "mock") {
      return {
        ok: true,
        policyCompliant: policy.policyCompliant,
        productionLiveCompliant: policy.productionLiveCompliant,
        details: `llm mock mode active (modelAlias=${model || "unset"}); ${policy.summary}`
      };
    }

    const reasons: string[] = [];
    const apiKey = this.env.LLM_OPENAI_API_KEY?.trim();
    if (!apiKey) {
      reasons.push("missing_openai_api_key");
    }
    if (!model) {
      reasons.push("missing_openai_model");
    }
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      reasons.push("invalid_openai_timeout");
    }

    return {
      ok: reasons.length === 0,
      policyCompliant: policy.policyCompliant,
      productionLiveCompliant: policy.productionLiveCompliant,
      details:
        reasons.length === 0
          ? `live mode ready (modelAlias=${model}, timeoutMs=${timeoutMs}); ${policy.summary}`
          : `live mode degraded (${reasons.join(",")}); ${policy.summary}`
    };
  }

  private deriveRunStatus(checks: PreflightCheckResult[]): PreflightRunStatus {
    if (checks.some((check) => check.status === "failed")) {
      return "failed";
    }
    if (checks.some((check) => check.status === "warn")) {
      return "warn";
    }
    return "passed";
  }

  private async collectDependencyChecks() {
    const observedAt = new Date().toISOString();
    const checks = {
      database: {
        ok: false,
        observedAt,
        details: "not_checked"
      },
      redis: {
        ok: false,
        observedAt,
        details: "not_checked"
      },
      objectStorage: {
        ok: false,
        observedAt,
        details: "not_checked"
      }
    };

    let redis: Redis | null = null;
    try {
      await this.prismaService.client.$queryRaw`SELECT 1`;
      checks.database.ok = true;
      checks.database.details = "query_ok";
    } catch (error) {
      checks.database.details = error instanceof Error ? error.message : "query_failed";
    }

    try {
      redis = new Redis(this.env.REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 1
      });
      await redis.connect();
      await redis.ping();
      checks.redis.ok = true;
      checks.redis.details = "ping_ok";
    } catch (error) {
      checks.redis.details = error instanceof Error ? error.message : "ping_failed";
    } finally {
      if (redis) {
        await redis.quit().catch(() => undefined);
      }
    }

    try {
      const storageProbe = await fetch(this.env.S3_ENDPOINT, { method: "GET" });
      checks.objectStorage.ok = storageProbe.ok || storageProbe.status < 500;
      checks.objectStorage.details = `http_${storageProbe.status}`;
    } catch (error) {
      checks.objectStorage.details = error instanceof Error ? error.message : "probe_failed";
    }

    return checks;
  }

  private async collectRuntimeHealth(): Promise<Record<"api" | "worker" | "scheduler", RuntimeHealthRecord>> {
    const [workerLastSeen, schedulerLastSeen] = await Promise.all([
      this.findRuntimeHeartbeat("worker"),
      this.findRuntimeHeartbeat("scheduler")
    ]);

    const nowIso = new Date().toISOString();

    return {
      api: {
        service: "api",
        status: "online",
        lastSeenAt: nowIso,
        staleAfterMs: this.runtimeStaleAfterMs
      },
      worker: this.toRuntimeRecord("worker", workerLastSeen),
      scheduler: this.toRuntimeRecord("scheduler", schedulerLastSeen)
    };
  }

  private async collectLlmExecutionHealth(): Promise<LlmExecutionHealthSnapshot> {
    const observedAt = new Date().toISOString();
    const queueCounts = await this.llmAssistQueue.getJobCounts("waiting", "active", "delayed");
    const waiting = queueCounts.waiting ?? 0;
    const active = queueCounts.active ?? 0;
    const delayed = queueCounts.delayed ?? 0;
    const queueDepth = waiting + active + delayed;

    const windowStart = new Date(Date.now() - this.env.LLM_CIRCUIT_BREAKER_WINDOW_MS);

    const [retryableBacklog, terminalFailuresInWindow, failureCandidates] = await Promise.all([
      this.prismaService.client.llmAssistExecution.count({
        where: {
          status: LlmAssistExecutionStatus.FAILED_RETRYABLE,
          retryEligible: true,
          nextRetryAt: { lte: new Date() }
        }
      }),
      this.prismaService.client.llmAssistExecution.count({
        where: {
          status: LlmAssistExecutionStatus.FAILED_TERMINAL,
          createdAt: { gte: windowStart }
        }
      }),
      this.prismaService.client.llmAssistExecution.findMany({
        where: {
          createdAt: { gte: windowStart },
          failureClass: {
            in: [
              LlmAssistFailureClass.NETWORK,
              LlmAssistFailureClass.RATE_LIMIT,
              LlmAssistFailureClass.TIMEOUT,
              LlmAssistFailureClass.PROVIDER_5XX
            ]
          }
        },
        select: { createdAt: true },
        orderBy: [{ createdAt: "desc" }],
        take: this.env.LLM_CIRCUIT_BREAKER_FAILURE_THRESHOLD + 5
      })
    ]);

    const circuitFailureCount = failureCandidates.length;
    let circuitState: "CLOSED" | "OPEN" | "HALF_OPEN" = "CLOSED";
    if (this.env.LLM_CIRCUIT_BREAKER_ENABLED && circuitFailureCount >= this.env.LLM_CIRCUIT_BREAKER_FAILURE_THRESHOLD) {
      const mostRecent = failureCandidates[0]?.createdAt;
      const elapsed = mostRecent ? Date.now() - mostRecent.getTime() : Number.POSITIVE_INFINITY;
      circuitState = elapsed < this.env.LLM_CIRCUIT_BREAKER_OPEN_MS ? "OPEN" : "HALF_OPEN";
    }

    const queuePressure = queueDepth / Math.max(1, this.env.LLM_EXECUTION_MAX_QUEUE_DEPTH);
    const status: "ok" | "degraded" =
      circuitState === "OPEN" || queuePressure >= 0.9 || retryableBacklog >= this.env.LLM_EXECUTION_MAX_ATTEMPTS * 20
        ? "degraded"
        : "ok";

    return {
      status,
      queueDepth,
      waiting,
      active,
      delayed,
      retryableBacklog,
      terminalFailuresInWindow,
      circuitState,
      circuitFailureCount,
      details: [
        `queueDepth=${queueDepth}/${this.env.LLM_EXECUTION_MAX_QUEUE_DEPTH}`,
        `retryableBacklog=${retryableBacklog}`,
        `terminalFailuresWindow=${terminalFailuresInWindow}`,
        `circuitState=${circuitState}`,
        `circuitFailuresWindow=${circuitFailureCount}`
      ].join("; "),
      observedAt
    };
  }

  private async collectLlmControlPlaneHealth(): Promise<LlmControlPlaneHealthSnapshot> {
    const observedAt = new Date().toISOString();
    const settings = await this.prismaService.client.llmAssistRuntimeSettings.findUnique({
      where: { id: "default" },
      select: {
        enabled: true,
        mode: true,
        killSwitchEnabled: true
      }
    });

    if (!settings) {
      return {
        status: "degraded",
        runtimeSettingsPresent: false,
        enabled: false,
        mode: null,
        laneRoutingEnabled: this.env.LLM_MODEL_ROUTING_ENABLED,
        effectiveModelByLane: {
          ASSIST_RESEARCH: this.env.LLM_MODEL_ROUTING_ENABLED ? this.env.LLM_ASSIST_PRIMARY_MODEL : this.env.LLM_OPENAI_MODEL,
          COMPOSITION: this.env.LLM_MODEL_ROUTING_ENABLED ? this.env.LLM_COMPOSITION_PRIMARY_MODEL : this.env.LLM_OPENAI_MODEL
        },
        allowedModes: [],
        policyCompliant: false,
        productionLiveCompliant: false,
        wiringReady: false,
        liveRequired: this.env.APP_ENV === "production",
        mockOverrideActive: false,
        mockOverrideReason: null,
        violations: ["runtime_settings_missing"],
        killSwitchEnabled: false,
        details: "runtime_settings_missing",
        observedAt
      };
    }

    const policy = evaluateLlmModePolicy({
      env: this.env,
      domain: "assist",
      mode: settings.mode as "mock" | "live" | "disabled"
    });
    const status: "ok" | "degraded" = settings.killSwitchEnabled || !policy.policyCompliant ? "degraded" : "ok";
    return {
      status,
      runtimeSettingsPresent: true,
      enabled: settings.enabled,
      mode: settings.mode,
      laneRoutingEnabled: this.env.LLM_MODEL_ROUTING_ENABLED,
      effectiveModelByLane: {
        ASSIST_RESEARCH: this.env.LLM_MODEL_ROUTING_ENABLED ? this.env.LLM_ASSIST_PRIMARY_MODEL : this.env.LLM_OPENAI_MODEL,
        COMPOSITION: this.env.LLM_MODEL_ROUTING_ENABLED ? this.env.LLM_COMPOSITION_PRIMARY_MODEL : this.env.LLM_OPENAI_MODEL
      },
      allowedModes: policy.allowedModes,
      policyCompliant: policy.policyCompliant,
      productionLiveCompliant: policy.productionLiveCompliant,
      wiringReady: policy.wiringReady,
      liveRequired: policy.liveRequired,
      mockOverrideActive: policy.mockOverrideActive,
      mockOverrideReason: policy.mockOverrideReason,
      violations: policy.violations,
      killSwitchEnabled: settings.killSwitchEnabled,
      details: `mode=${settings.mode}; enabled=${String(settings.enabled)}; killSwitch=${String(settings.killSwitchEnabled)}; laneRouting=${String(this.env.LLM_MODEL_ROUTING_ENABLED)}; assistModel=${this.env.LLM_MODEL_ROUTING_ENABLED ? this.env.LLM_ASSIST_PRIMARY_MODEL : this.env.LLM_OPENAI_MODEL}; compositionModel=${this.env.LLM_MODEL_ROUTING_ENABLED ? this.env.LLM_COMPOSITION_PRIMARY_MODEL : this.env.LLM_OPENAI_MODEL}; ${policy.summary}`,
      observedAt
    };
  }

  private async collectLlmLaneEvaluation(): Promise<LlmLaneEvaluationSnapshot> {
    const observedAt = new Date().toISOString();
    const trendWindowDays = 7;
    const windowStart = new Date(Date.now() - trendWindowDays * 24 * 60 * 60 * 1000);

    const [assistExecutions, assistOverrides, compositionRuns, renderedArtifacts] = await Promise.all([
      this.prismaService.client.llmAssistExecution.findMany({
        where: { createdAt: { gte: windowStart } },
        select: {
          status: true,
          fallbackUsed: true,
          latencyMs: true,
          inputTokens: true,
          outputTokens: true,
          totalTokens: true,
          provider: true,
          modelResolved: true,
          promptVersion: true,
          failureCode: true
        }
      }),
      this.prismaService.client.eventLedgerEntry.count({
        where: {
          eventType: "ingestion_llm_assist.llm_assist_override_approved",
          timestamp: { gte: windowStart }
        }
      }),
      this.prismaService.client.outboundCompositionRun.findMany({
        where: { createdAt: { gte: windowStart } },
        select: {
          status: true,
          fallbackReason: true,
          reviewReason: true,
          providerName: true,
          providerModel: true
        }
      }),
      this.prismaService.client.renderedOutboundArtifact.findMany({
        where: { createdAt: { gte: windowStart } },
        select: {
          tokenUsagePrompt: true,
          tokenUsageCompletion: true,
          latencyMs: true,
          reviewRequired: true,
          factUsageSummary: true,
          sourceRun: {
            select: {
              status: true,
              fallbackReason: true,
              reviewReason: true,
              providerName: true,
              providerModel: true
            }
          }
        }
      })
    ]);

    const assistSampleSize = assistExecutions.length;
    const assistSucceeded = assistExecutions.filter((entry) => entry.status === LlmAssistExecutionStatus.SUCCEEDED).length;
    const assistReviewRequired = assistExecutions.filter((entry) => entry.status === LlmAssistExecutionStatus.REVIEW_REQUIRED).length;
    const assistFallbacks = assistExecutions.filter((entry) => entry.fallbackUsed).length;
    const assistDuplicateOrMismatch = assistExecutions.filter((entry) => {
      const code = (entry.failureCode ?? "").toLowerCase();
      return code.includes("duplicate") || code.includes("mismatch");
    }).length;
    const assistLatencyMs = this.averageNumber(assistExecutions.map((entry) => entry.latencyMs));
    const assistInputTokens = assistExecutions.reduce((sum, entry) => sum + Math.max(0, entry.inputTokens ?? 0), 0);
    const assistOutputTokens = assistExecutions.reduce((sum, entry) => sum + Math.max(0, entry.outputTokens ?? 0), 0);
    const assistEstimatedCostUsd = assistExecutions.reduce(
      (sum, entry) =>
        sum +
        this.estimateLaneRunCostUsd({
          llmLane: "ASSIST_RESEARCH",
          inputTokens: entry.inputTokens ?? 0,
          outputTokens: entry.outputTokens ?? 0
        }),
      0
    );
    const assistProvenanceComplete = assistExecutions.filter(
      (entry) => Boolean(entry.provider?.trim()) && Boolean(entry.modelResolved?.trim()) && Boolean(entry.promptVersion?.trim())
    ).length;

    const compositionSampleSize = compositionRuns.length;
    const compositionPassCount = compositionRuns.filter((entry) =>
      ["COMPOSED", "VALIDATED", "READY_TO_SEND"].includes(String(entry.status))
    ).length;
    const compositionFallbackCount = compositionRuns.filter((entry) => Boolean(entry.fallbackReason?.trim())).length;
    const compositionStructuredInvalidCount = compositionRuns.filter(
      (entry) => (entry.fallbackReason ?? "").trim() === "llm_structured_output_validation_failed"
    ).length;

    const compositionLatencyMs = this.averageNumber(renderedArtifacts.map((entry) => entry.latencyMs));
    const compositionInputTokens = renderedArtifacts.reduce((sum, entry) => sum + Math.max(0, entry.tokenUsagePrompt ?? 0), 0);
    const compositionOutputTokens = renderedArtifacts.reduce((sum, entry) => sum + Math.max(0, entry.tokenUsageCompletion ?? 0), 0);
    const compositionEstimatedCostUsd = renderedArtifacts.reduce(
      (sum, entry) =>
        sum +
        this.estimateLaneRunCostUsd({
          llmLane: "COMPOSITION",
          inputTokens: entry.tokenUsagePrompt ?? 0,
          outputTokens: entry.tokenUsageCompletion ?? 0
        }),
      0
    );
    const compositionReviewRequiredCount = renderedArtifacts.filter(
      (entry) =>
        entry.reviewRequired ||
        Boolean(entry.sourceRun.reviewReason?.trim()) ||
        Boolean(entry.sourceRun.fallbackReason?.trim())
    ).length;

    const compositionFactUsageEffectiveModels = renderedArtifacts.map((entry) => {
      const summary = this.payloadObject(entry.factUsageSummary);
      return this.readString(summary.effectiveModel);
    });
    const compositionFactUsageProviders = renderedArtifacts.map((entry) => {
      const summary = this.payloadObject(entry.factUsageSummary);
      return this.readString(summary.provider);
    });

    const assistTelemetry: LlmLaneRuntimeTelemetry = {
      llmLane: "ASSIST_RESEARCH",
      effectiveModel: this.mostCommonString(
        assistExecutions.map((entry) => entry.modelResolved),
        this.env.LLM_MODEL_ROUTING_ENABLED ? this.env.LLM_ASSIST_PRIMARY_MODEL : this.env.LLM_OPENAI_MODEL
      ),
      effectiveProvider: this.mostCommonString(
        assistExecutions.map((entry) => entry.provider),
        "openai"
      ),
      effectiveMode: this.env.LLM_MODE,
      latencyMs: assistLatencyMs,
      inputTokens: assistSampleSize > 0 ? Math.round(assistInputTokens / assistSampleSize) : 0,
      outputTokens: assistSampleSize > 0 ? Math.round(assistOutputTokens / assistSampleSize) : 0,
      estimatedCostUsd: Number(assistEstimatedCostUsd.toFixed(6)),
      fallbackUsed: assistFallbacks > 0,
      reviewRequired: assistReviewRequired > 0,
      sampleSize: assistSampleSize,
      trendWindowDays,
      fallbackRate: this.ratio(assistFallbacks, assistSampleSize)
    };

    const compositionTelemetry: LlmLaneRuntimeTelemetry = {
      llmLane: "COMPOSITION",
      effectiveModel: this.mostCommonString(
        [...compositionFactUsageEffectiveModels, ...compositionRuns.map((entry) => entry.providerModel)],
        this.env.LLM_MODEL_ROUTING_ENABLED ? this.env.LLM_COMPOSITION_PRIMARY_MODEL : this.env.LLM_OPENAI_MODEL
      ),
      effectiveProvider: this.mostCommonString(
        [...compositionFactUsageProviders, ...compositionRuns.map((entry) => entry.providerName)],
        "openai"
      ),
      effectiveMode: this.env.LLM_MODE,
      latencyMs: compositionLatencyMs,
      inputTokens: renderedArtifacts.length > 0 ? Math.round(compositionInputTokens / renderedArtifacts.length) : 0,
      outputTokens: renderedArtifacts.length > 0 ? Math.round(compositionOutputTokens / renderedArtifacts.length) : 0,
      estimatedCostUsd: Number(compositionEstimatedCostUsd.toFixed(6)),
      fallbackUsed: compositionFallbackCount > 0,
      reviewRequired: compositionReviewRequiredCount > 0,
      sampleSize: compositionSampleSize,
      trendWindowDays,
      fallbackRate: this.ratio(compositionFallbackCount, compositionSampleSize)
    };

    const assistEvaluation = {
      candidatePrecisionAfterReview: this.ratio(assistSucceeded, assistSampleSize),
      provenanceCompletenessRate: this.ratio(assistProvenanceComplete, assistSampleSize),
      reviewRequiredRate: this.ratio(assistReviewRequired, assistSampleSize),
      overrideRate: this.ratio(assistOverrides, Math.max(assistReviewRequired, 1)),
      duplicateOrMismatchRate: this.ratio(assistDuplicateOrMismatch, assistSampleSize),
      latencyPerRunMs: assistLatencyMs,
      costPerAcceptedRunUsd:
        assistSucceeded > 0 ? Number((assistEstimatedCostUsd / assistSucceeded).toFixed(6)) : null
    };

    const compositionEvaluation = {
      copyAcceptancePassRate: this.ratio(compositionPassCount, compositionSampleSize),
      structuredOutputValidityRate: this.ratio(
        compositionSampleSize - compositionStructuredInvalidCount,
        compositionSampleSize
      ),
      deterministicFallbackRate: this.ratio(compositionFallbackCount, compositionSampleSize),
      latencyPerRequestMs: compositionLatencyMs,
      tokenPerMessage:
        renderedArtifacts.length > 0 ? Math.round((compositionInputTokens + compositionOutputTokens) / renderedArtifacts.length) : null,
      costPerMessageUsd:
        renderedArtifacts.length > 0 ? Number((compositionEstimatedCostUsd / renderedArtifacts.length).toFixed(6)) : null,
      operatorRevisionFrequency: this.ratio(compositionReviewRequiredCount, Math.max(renderedArtifacts.length, 1))
    };

    const status: "ok" | "degraded" =
      compositionEvaluation.structuredOutputValidityRate < 0.6 ||
      compositionEvaluation.deterministicFallbackRate > 0.5 ||
      assistEvaluation.reviewRequiredRate > 0.6
        ? "degraded"
        : "ok";

    return {
      status,
      details: [
        `assistSampleSize=${assistSampleSize}`,
        `compositionSampleSize=${compositionSampleSize}`,
        `assistReviewRequiredRate=${assistEvaluation.reviewRequiredRate}`,
        `compositionFallbackRate=${compositionEvaluation.deterministicFallbackRate}`,
        `compositionStructuredValidityRate=${compositionEvaluation.structuredOutputValidityRate}`
      ].join("; "),
      observedAt,
      assist: {
        evaluationCriteria: assistEvaluation,
        telemetry: assistTelemetry
      },
      composition: {
        evaluationCriteria: compositionEvaluation,
        telemetry: compositionTelemetry
      }
    };
  }

  private async collectWeeklyReportHealth(): Promise<WeeklyReportHealthSnapshot> {
    const observedAt = new Date().toISOString();
    const staleThresholdHours = this.env.WEEKLY_REPORT_STALE_THRESHOLD_HOURS;
    const staleThresholdMs = staleThresholdHours * 60 * 60 * 1000;
    const backlogRetentionCutoff = new Date(Date.now() - this.weeklyBacklogLookbackMs);

    const queueCounts = await this.weeklyReportQueue.getJobCounts("waiting", "active", "delayed");
    const waiting = queueCounts.waiting ?? 0;
    const active = queueCounts.active ?? 0;
    const delayed = queueCounts.delayed ?? 0;
    const queueDepth = waiting + active + delayed;

    const [lastBacklogResetAt, lastSuccess, lastFailure] = await Promise.all([
      this.findLatestWeeklyBacklogClearedAt(),
      this.prismaService.client.eventLedgerEntry.findFirst({
        where: {
          entityType: "weekly_report_runtime",
          eventType: {
            in: ["reports.weekly_report.completed", "reports.weekly_report.worker_completed"]
          }
        },
        orderBy: [{ timestamp: "desc" }, { createdAt: "desc" }],
        select: { timestamp: true }
      }),
      this.prismaService.client.eventLedgerEntry.findFirst({
        where: {
          entityType: "weekly_report_runtime",
          eventType: "reports.weekly_report.failed"
        },
        orderBy: [{ timestamp: "desc" }, { createdAt: "desc" }],
        select: {
          timestamp: true,
          normalizedPayload: true
        }
      })
    ]);

    if (queueDepth === 0) {
      await this.writeWeeklyBacklogClearedMarker({ observedAt, lastBacklogResetAt });
    }

    const backlogAnchor = this.resolveWeeklyBacklogSearchAnchor({
      lastBacklogResetAt,
      retentionCutoff: backlogRetentionCutoff
    });

    const oldestJob = queueDepth > 0 ? await this.findOldestWeeklyReportJob({ since: backlogAnchor }) : null;

    const oldestUnprocessedAgeMsRaw = oldestJob?.timestamp
      ? Math.max(0, Date.now() - oldestJob.timestamp.getTime())
      : null;
    const backlogSourceIsFresh =
      oldestUnprocessedAgeMsRaw == null || oldestUnprocessedAgeMsRaw <= this.weeklyBacklogSourceFreshnessMs;
    const oldestUnprocessedAgeMs =
      queueDepth === 0 ? null : backlogSourceIsFresh ? oldestUnprocessedAgeMsRaw : null;
    const oldestUnprocessedAgeState: WeeklyReportHealthSnapshot["oldestUnprocessedAgeState"] =
      queueDepth === 0
        ? "none"
        : oldestUnprocessedAgeMsRaw == null
          ? "unavailable"
          : backlogSourceIsFresh
            ? "active"
            : "stale";
    const lastScheduledSuccessAt = lastSuccess?.timestamp.toISOString() ?? null;
    const lastScheduledFailureAt = lastFailure?.timestamp.toISOString() ?? null;

    const failurePayload = this.payloadObject(lastFailure?.normalizedPayload);
    const mostRecentFailureSummary = this.readString(failurePayload.error);

    const staleWindowDetected = !lastScheduledSuccessAt || Date.now() - new Date(lastScheduledSuccessAt).getTime() > staleThresholdMs;

    const status: "ok" | "degraded" = staleWindowDetected || queueDepth > 200 ? "degraded" : "ok";

    return {
      status,
      queueDepth,
      waiting,
      active,
      delayed,
      oldestUnprocessedAgeMs,
      oldestUnprocessedAgeState,
      lastScheduledSuccessAt,
      lastScheduledFailureAt,
      mostRecentFailureSummary,
      staleWindowDetected,
      staleThresholdHours,
      details: [
        `queueDepth=${queueDepth}`,
        `oldestUnprocessedAgeMs=${oldestUnprocessedAgeMs ?? "null"}`,
        `oldestUnprocessedAgeState=${oldestUnprocessedAgeState}`,
        `backlogAnchor=${backlogAnchor.toISOString()}`,
        `retentionCutoff=${backlogRetentionCutoff.toISOString()}`,
        `lastScheduledSuccessAt=${lastScheduledSuccessAt ?? "none"}`,
        `lastScheduledFailureAt=${lastScheduledFailureAt ?? "none"}`,
        `staleWindowDetected=${String(staleWindowDetected)}`
      ].join("; "),
      observedAt
    };
  }

  private resolveWeeklyBacklogSearchAnchor(input: { lastBacklogResetAt: Date | null; retentionCutoff: Date }): Date {
    if (!input.lastBacklogResetAt) {
      return input.retentionCutoff;
    }
    return input.lastBacklogResetAt.getTime() >= input.retentionCutoff.getTime()
      ? input.lastBacklogResetAt
      : input.retentionCutoff;
  }

  private async collectComposerPreflightChecks(): Promise<PreflightCheckResult[]> {
    const observedAt = new Date().toISOString();

    const llmRequiredCampaigns = await this.prismaService.client.campaign.count({
      where: {
        compositionPolicy: {
          in: [CampaignCompositionPolicy.LLM_BOUNDED, CampaignCompositionPolicy.LLM_PREMIUM]
        }
      }
    });
    const providerReadiness = this.collectLlmProviderReadiness("composition");
    const providerCheck: PreflightCheckResult = {
      checkKey: "composer_provider_configured",
      label: "Outbound composer provider configuration",
      status:
        llmRequiredCampaigns > 0 && !providerReadiness.ok
          ? "failed"
          : providerReadiness.ok
            ? "passed"
            : "warn",
      details:
        llmRequiredCampaigns > 0
          ? `llmRequiredCampaigns=${llmRequiredCampaigns}; ${providerReadiness.details}`
          : `No campaigns currently require LLM composition; ${providerReadiness.details}`,
      observedAt
    };

    const queueCounts = await this.outboundCompositionQueue.getJobCounts("wait", "active", "delayed", "failed");
    const workerLastSeen = await this.findRuntimeHeartbeat("worker");
    const workerRecord = this.toRuntimeRecord("worker", workerLastSeen);
    const queuePathCheck: PreflightCheckResult = {
      checkKey: "composer_queue_worker_path",
      label: "Outbound composition queue and worker path",
      status:
        this.env.OUTBOUND_COMPOSITION_QUEUE_ENABLED && workerRecord.status !== "online"
          ? "warn"
          : "passed",
      details: `queueEnabled=${String(this.env.OUTBOUND_COMPOSITION_QUEUE_ENABLED)}; queueDepth=${(queueCounts.wait ?? 0) + (queueCounts.active ?? 0) + (queueCounts.delayed ?? 0)}; failed=${queueCounts.failed ?? 0}; workerStatus=${workerRecord.status}; workerLastSeen=${workerRecord.lastSeenAt ?? "none"}`,
      observedAt
    };

    const latestRun = await this.prismaService.client.outboundCompositionRun.findFirst({
      orderBy: [{ createdAt: "desc" }],
      select: {
        promptVersion: true,
        schemaVersion: true
      }
    });
    const versionCheck: PreflightCheckResult = {
      checkKey: "composer_prompt_schema_versions",
      label: "Outbound composer prompt/schema versions",
      status: latestRun ? "passed" : "warn",
      details: latestRun
        ? `promptVersion=${latestRun.promptVersion ?? "n/a"}; schemaVersion=${latestRun.schemaVersion ?? "n/a"}`
        : "No composition runs yet; runtime will use envelope defaults when composing",
      observedAt
    };

    const templateDryRunCampaign = await this.prismaService.client.campaign.findFirst({
      select: {
        id: true,
        playbook: {
          select: {
            id: true,
            status: true
          }
        }
      },
      orderBy: [{ updatedAt: "desc" }]
    });
    const templateDryRunOk =
      templateDryRunCampaign?.playbook?.status === "ACTIVE"
        ? await this.prismaService.client.template.findFirst({
            where: {
              playbookId: templateDryRunCampaign.playbook.id,
              status: TemplateStatus.APPROVED
            },
            select: { id: true }
          })
        : null;
    const templateResolutionCheck: PreflightCheckResult = {
      checkKey: "composer_template_resolution_dry_run",
      label: "Outbound composer template-resolution dry run",
      status: templateDryRunOk ? "passed" : "warn",
      details: templateDryRunOk
        ? `Dry-run resolved approved template ${templateDryRunOk.id}`
        : "No approved template resolution path found during dry run",
      observedAt
    };

    const guardrailPolicyRecord = await this.prismaService.client.campaign.findFirst({
      select: {
        id: true,
        compositionPolicy: true,
        allowDeterministicFallback: true,
        maxPersonalizationDepth: true,
        bannedClaimClasses: true
      },
      orderBy: [{ updatedAt: "desc" }]
    });
    const guardrailPolicyCheck: PreflightCheckResult = {
      checkKey: "composer_guardrail_policy_load",
      label: "Outbound composer guardrail policy load",
      status: guardrailPolicyRecord ? "passed" : "warn",
      details: guardrailPolicyRecord
        ? `campaignId=${guardrailPolicyRecord.id}; policy=${guardrailPolicyRecord.compositionPolicy}; fallback=${String(guardrailPolicyRecord.allowDeterministicFallback)}; maxDepth=${guardrailPolicyRecord.maxPersonalizationDepth ?? "n/a"}`
        : "No campaign record available for guardrail policy load",
      observedAt
    };

    const fallbackTemplate = await this.prismaService.client.template.findFirst({
      where: {
        status: TemplateStatus.APPROVED,
        templateType: TemplateType.FIRST_TOUCH
      },
      select: {
        id: true,
        subjectFramework: true,
        bodyFramework: true
      }
    });
    const fallbackRenderCheck: PreflightCheckResult = {
      checkKey: "composer_deterministic_fallback_render",
      label: "Outbound composer deterministic fallback render sample",
      status:
        fallbackTemplate && fallbackTemplate.bodyFramework.trim().length > 0
          ? "passed"
          : "warn",
      details: fallbackTemplate
        ? `fallbackTemplate=${fallbackTemplate.id}; subjectPresent=${String(Boolean(fallbackTemplate.subjectFramework?.trim()))}; bodyPresent=${String(fallbackTemplate.bodyFramework.trim().length > 0)}`
        : "No approved FIRST_TOUCH template available for deterministic fallback sample",
      observedAt
    };

    return [
      providerCheck,
      queuePathCheck,
      versionCheck,
      templateResolutionCheck,
      guardrailPolicyCheck,
      fallbackRenderCheck
    ];
  }

  private async findOldestWeeklyReportJob(input?: { since: Date | null }) {
    return this.prismaService.client.eventLedgerEntry.findFirst({
      where: {
        entityType: "weekly_report_runtime",
        eventType: {
          in: ["reports.weekly_report.enqueued", "reports.weekly_report.claimed", "reports.weekly_report.retry_scheduled"]
        },
        ...(input?.since ? { timestamp: { gte: input.since } } : {})
      },
      orderBy: [{ timestamp: "asc" }, { createdAt: "asc" }],
      select: {
        timestamp: true
      }
    });
  }

  private async collectSendingIdentityDnsHealth(): Promise<SendingIdentityDnsHealthSnapshot> {
    const observedAt = new Date().toISOString();
    const staleCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [
      failedVerificationCount,
      staleVerificationCount,
      authMisconfiguredCount,
      activationBlockedCount,
      repeatedProvisioningFailures,
      sendgridUnconfiguredCount,
      sendgridAuthPendingCount,
      sendgridAuthFailedCount,
      sendgridSyncStaleCount,
      sendgridActivationBlockedCount,
      sendgridProviderMismatchCount
    ] = await Promise.all([
        this.prismaService.client.sendingIdentityDnsCheckRun.count({
          where: {
            status: {
              in: ["FAILED", "PARTIAL"]
            }
          }
        }),
        this.prismaService.client.sendingIdentityDnsRecord.count({
          where: {
            lastCheckedAt: { lt: staleCutoff }
          }
        }),
        this.prismaService.client.sendingIdentity.count({
          where: {
            AND: [
              {
                OR: [{ spfStatus: false }, { dkimStatus: false }, { dmarcStatus: false }]
              },
              {
                OR: [
                  { providerType: { not: "SENDGRID" } },
                  { providerType: "SENDGRID", providerAuthStatus: "VERIFIED" }
                ]
              }
            ]
          }
        }),
        this.prismaService.client.sendingIdentity.count({
          where: {
            status: {
              in: ["AUTHENTICATED", "WARMING"]
            },
            AND: [
              {
                OR: [
                  { spfStatus: false },
                  { dkimStatus: false },
                  { dmarcStatus: false },
                  { warmupState: "NOT_STARTED" },
                  { reputationStatus: "CRITICAL" }
                ]
              },
              {
                OR: [
                  { providerType: { not: "SENDGRID" } },
                  { providerType: "SENDGRID", providerAuthStatus: "VERIFIED" }
                ]
              }
            ]
          }
        }),
        this.prismaService.client.sendingIdentityDnsProvisioningSession.groupBy({
          by: ["sendingIdentityId"],
          where: {
            status: {
              in: ["FAILED", "PARTIAL", "MANUAL_REQUIRED"]
            }
          },
          _count: {
            sendingIdentityId: true
          }
        }),
        this.prismaService.client.sendingIdentity.count({
          where: {
            providerType: "SENDGRID",
            providerAuthStatus: "UNCONFIGURED"
          }
        }),
        this.prismaService.client.sendingIdentity.count({
          where: {
            providerType: "SENDGRID",
            providerAuthStatus: "PENDING"
          }
        }),
        this.prismaService.client.sendingIdentity.count({
          where: {
            providerType: "SENDGRID",
            providerAuthStatus: "FAILED"
          }
        }),
        this.prismaService.client.sendingIdentity.count({
          where: {
            providerType: "SENDGRID",
            OR: [{ providerLastCheckedAt: null }, { providerLastCheckedAt: { lt: staleCutoff } }]
          }
        }),
        this.prismaService.client.sendingIdentity.count({
          where: {
            providerType: "SENDGRID",
            status: {
              in: ["AUTHENTICATED", "WARMING"]
            },
            providerAuthStatus: {
              not: "VERIFIED"
            }
          }
        }),
        this.prismaService.client.sendingIdentity.count({
          where: {
            OR: [
              {
                providerType: "SENDGRID",
                provider: {
                  not: {
                    in: ["sendgrid", "SendGrid", "SENDGRID"]
                  }
                }
              },
              {
                provider: {
                  in: ["sendgrid", "SendGrid", "SENDGRID"]
                },
                providerType: {
                  not: "SENDGRID"
                }
              }
            ]
          }
        })
      ]);

    const repeatedProvisioningFailureCount = repeatedProvisioningFailures.filter(
      (entry) => (entry._count?.sendingIdentityId ?? 0) >= 2
    ).length;

    const reasonCodes: string[] = [];
    if (failedVerificationCount > 0) reasonCodes.push("dns_identity_verification_failure");
    if (staleVerificationCount > 0) reasonCodes.push("dns_verification_stale");
    if (authMisconfiguredCount > 0) reasonCodes.push("dns_auth_misconfigured");
    if (activationBlockedCount > 0) reasonCodes.push("dns_activation_blocked");
    if (repeatedProvisioningFailureCount > 0) reasonCodes.push("dns_provisioning_repeated_failures");
    if (sendgridUnconfiguredCount > 0) reasonCodes.push("sendgrid_identity_unconfigured");
    if (sendgridAuthPendingCount > 0) reasonCodes.push("sendgrid_identity_auth_pending");
    if (sendgridAuthFailedCount > 0) reasonCodes.push("sendgrid_identity_auth_failed");
    if (sendgridSyncStaleCount > 0) reasonCodes.push("sendgrid_identity_sync_stale");
    if (sendgridActivationBlockedCount > 0) reasonCodes.push("sendgrid_identity_activation_blocked");
    if (sendgridProviderMismatchCount > 0) reasonCodes.push("sendgrid_identity_provider_mismatch");

    return {
      status: reasonCodes.length > 0 ? "degraded" : "ok",
      reasonCodes,
      failedVerificationCount,
      staleVerificationCount,
      authMisconfiguredCount,
      activationBlockedCount,
      repeatedProvisioningFailureCount,
      sendgridUnconfiguredCount,
      sendgridAuthPendingCount,
      sendgridAuthFailedCount,
      sendgridSyncStaleCount,
      sendgridActivationBlockedCount,
      sendgridProviderMismatchCount,
      observedAt
    };
  }

  private async findLatestWeeklyBacklogClearedAt(): Promise<Date | null> {
    const latest = await this.prismaService.client.eventLedgerEntry.findFirst({
      where: {
        entityType: "weekly_report_runtime",
        eventType: "reports.weekly_report.backlog_cleared"
      },
      orderBy: [{ timestamp: "desc" }, { createdAt: "desc" }],
      select: { timestamp: true }
    });
    return latest?.timestamp ?? null;
  }

  private async writeWeeklyBacklogClearedMarker(input: { observedAt: string; lastBacklogResetAt: Date | null }): Promise<void> {
    const lastResetAgeMs = input.lastBacklogResetAt ? Date.now() - input.lastBacklogResetAt.getTime() : Number.POSITIVE_INFINITY;
    if (lastResetAgeMs < 5 * 60 * 1000) {
      return;
    }

    try {
      await this.prismaService.client.eventLedgerEntry.create({
        data: {
          entityType: "weekly_report_runtime",
          entityId: "system",
          eventType: "reports.weekly_report.backlog_cleared",
          eventSource: "SYSTEM_RULE",
          normalizedPayload: {
            observedAt: input.observedAt,
            reason: "queue_depth_zero"
          }
        }
      });
    } catch (error) {
      this.logger.warn(`weekly_report_backlog_cleared_marker_failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private async findRuntimeHeartbeat(service: "worker" | "scheduler"): Promise<string | null> {
    const heartbeat = await this.prismaService.client.eventLedgerEntry.findFirst({
      where: {
        entityType: "runtime_service",
        entityId: service,
        eventType: {
          in: ["runtime.heartbeat", "runtime.online"]
        }
      },
      orderBy: [{ timestamp: "desc" }, { createdAt: "desc" }],
      select: {
        timestamp: true
      }
    });

    return heartbeat?.timestamp.toISOString() ?? null;
  }

  private toRuntimeRecord(service: "worker" | "scheduler", lastSeenAt: string | null): RuntimeHealthRecord {
    if (!lastSeenAt) {
      return {
        service,
        status: "unknown",
        lastSeenAt: null,
        staleAfterMs: this.runtimeStaleAfterMs
      };
    }

    const ageMs = Date.now() - new Date(lastSeenAt).getTime();
    return {
      service,
      status: ageMs <= this.runtimeStaleAfterMs ? "online" : "stale",
      lastSeenAt,
      staleAfterMs: this.runtimeStaleAfterMs
    };
  }

  private async writePreflightEvent(runId: string, eventType: string, payload: Record<string, unknown>) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "system_preflight_run",
      entityId: runId,
      eventType,
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: payload
    });
  }

  private async safeWritePreflightEvent(runId: string, eventType: string, payload: Record<string, unknown>) {
    try {
      await this.writePreflightEvent(runId, eventType, payload);
    } catch (error) {
      this.logger.error(
        JSON.stringify({
          message: "system_preflight_event_write_failed",
          runId,
          eventType,
          error: error instanceof Error ? error.message : String(error)
        })
      );
    }
  }

  private payloadObject(value: unknown): Record<string, unknown> {
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  }

  private readString(value: unknown): string | null {
    return typeof value === "string" ? value : null;
  }

  private ratio(numerator: number, denominator: number): number {
    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
      return 0;
    }
    return Number((numerator / denominator).toFixed(4));
  }

  private averageNumber(values: Array<number | null | undefined>): number | null {
    const numbers = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
    if (numbers.length === 0) {
      return null;
    }
    const total = numbers.reduce((sum, value) => sum + value, 0);
    return Number((total / numbers.length).toFixed(2));
  }

  private estimateLaneRunCostUsd(input: {
    llmLane: LlmRoutingLane;
    inputTokens: number;
    outputTokens: number;
  }): number {
    const safeInputTokens = Math.max(0, Math.floor(input.inputTokens));
    const safeOutputTokens = Math.max(0, Math.floor(input.outputTokens));
    const perInputToken = input.llmLane === "ASSIST_RESEARCH" ? 0.0000018 : 0.0000012;
    const perOutputToken = input.llmLane === "ASSIST_RESEARCH" ? 0.0000032 : 0.0000024;
    const estimated = safeInputTokens * perInputToken + safeOutputTokens * perOutputToken;
    const maxCostPerRun =
      input.llmLane === "ASSIST_RESEARCH"
        ? this.env.LLM_ASSIST_MAX_COST_USD_PER_RUN
        : this.env.LLM_COMPOSITION_MAX_COST_USD_PER_RUN;
    return Math.min(maxCostPerRun, Number(estimated.toFixed(6)));
  }

  private mostCommonString(values: Array<string | null | undefined>, fallback: string): string {
    const counts = new Map<string, number>();
    for (const value of values) {
      if (typeof value !== "string") {
        continue;
      }
      const normalized = value.trim();
      if (!normalized) {
        continue;
      }
      counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    }
    let best = fallback;
    let bestCount = 0;
    for (const [value, count] of counts.entries()) {
      if (count > bestCount) {
        best = value;
        bestCount = count;
      }
    }
    return best;
  }

  private isCheckResult(value: unknown): value is PreflightCheckResult {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return false;
    }
    const record = value as Record<string, unknown>;
    return (
      typeof record.checkKey === "string" &&
      typeof record.label === "string" &&
      (record.status === "passed" || record.status === "warn" || record.status === "failed") &&
      typeof record.observedAt === "string"
    );
  }

  private createRunId() {
    return `pfr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  private aggregateStatus(statuses: OperationalHealthStatus[]): OperationalHealthStatus {
    const rank: Record<OperationalHealthStatus, number> = {
      ok: 0,
      warning: 1,
      degraded: 2,
      down: 3
    };
    return statuses.reduce<OperationalHealthStatus>((worst, current) => (rank[current] > rank[worst] ? current : worst), "ok");
  }

  private async safeCollect<T>(area: string, action: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await action();
    } catch (error) {
      this.logger.error(
        JSON.stringify({
          message: "system_health_collection_failed",
          area,
          error: error instanceof Error ? error.message : String(error)
        })
      );
      return fallback;
    }
  }
}

