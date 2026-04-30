import { BadRequestException, Injectable } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import {
  LlmAssistExecutionStatus,
  LlmRuntimeMode,
  prisma,
  type LlmAssistRuntimeSettings,
  type Prisma
} from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { evaluateLlmModePolicy } from "../llm-governance/llm-mode-policy";
import { UpdateLlmRuntimeSettingsDto } from "./dto/update-runtime-settings.dto";

type LlmControlPlaneEnvShape = ReturnType<typeof loadAppEnv> & {
  LLM_MODEL_ROUTING_ENABLED: boolean;
  LLM_TWO_LANE_ROUTING_PHASE:
    | "phase0_instrument_only"
    | "phase1_control_plane_split"
    | "phase2_composition_rollout"
    | "phase3_assist_rollout";
  LLM_ASSIST_LANE_ENABLED: boolean;
  LLM_COMPOSITION_LANE_ENABLED: boolean;
  LLM_ASSIST_LANE_KILL_SWITCH_ENABLED: boolean;
  LLM_COMPOSITION_LANE_KILL_SWITCH_ENABLED: boolean;
  LLM_ASSIST_LANE_ALLOWLIST_CLIENT_IDS: string;
  LLM_ASSIST_LANE_ALLOWLIST_CAMPAIGN_IDS: string;
  LLM_COMPOSITION_LANE_ALLOWLIST_CLIENT_IDS: string;
  LLM_COMPOSITION_LANE_ALLOWLIST_CAMPAIGN_IDS: string;
  LLM_PROD_ENABLE_ASSIST_LANE: boolean;
  LLM_PROD_ENABLE_COMPOSITION_LANE: boolean;
  LLM_ASSIST_PRIMARY_MODEL: string;
  LLM_COMPOSITION_PRIMARY_MODEL: string;
  LLM_ASSIST_REASONING_EFFORT: "none" | "low" | "medium" | "high" | "xhigh";
  LLM_COMPOSITION_REASONING_EFFORT: "none" | "low" | "medium" | "high" | "xhigh";
  LLM_ASSIST_MAX_COST_USD_PER_RUN: number;
  LLM_COMPOSITION_MAX_COST_USD_PER_RUN: number;
  LLM_ROUTING_LOG_EFFECTIVE_MODEL: boolean;
  LLM_ROUTING_EVAL_SAMPLING_RATE: number;
};

type LlmRoutingLane = "ASSIST_RESEARCH" | "COMPOSITION";

export type EffectiveLlmRuntimeSettings = {
  enabled: boolean;
  mode: "disabled" | "mock" | "live";
  laneRouting: {
    enabled: boolean;
    rolloutPhase:
      | "phase0_instrument_only"
      | "phase1_control_plane_split"
      | "phase2_composition_rollout"
      | "phase3_assist_rollout";
    rolloutPhaseDescription: string;
    lanes: {
      assist: "ASSIST_RESEARCH";
      composition: "COMPOSITION";
    };
    laneEnabledByEnvironment: Record<LlmRoutingLane, boolean>;
    laneEnabledByConfig: Record<LlmRoutingLane, boolean>;
    laneKillSwitchByConfig: Record<LlmRoutingLane, boolean>;
    laneAllowlistByConfig: Record<LlmRoutingLane, { clientIds: string[]; campaignIds: string[] }>;
    effectiveModelByLane: Record<LlmRoutingLane, string>;
    reasoningEffortByLane: Record<LlmRoutingLane, "none" | "low" | "medium" | "high" | "xhigh">;
    maxCostUsdPerRunByLane: Record<LlmRoutingLane, number>;
    routingLogEffectiveModel: boolean;
    routingEvalSamplingRate: number;
  };
  killSwitchEnabled: boolean;
  promptVersion: string | null;
  approvedPromptVersions: string[];
  accountAssistEnabled: boolean;
  contactAssistEnabled: boolean;
  forceReviewOnUncertainty: boolean;
  maxInFlight: number;
  maxAttempts: number;
  perHourRunCap: number | null;
  dailyBudgetUsd: number | null;
  dailyTokenBudget: number | null;
  allowlistClientIds: string[];
  allowlistCampaignIds: string[];
  canaryPercent: number;
  canaryWritable: false;
  freezeWrites: boolean;
  policy: {
    domain: "assist";
    environment: string;
    allowedModes: Array<"mock" | "live" | "disabled">;
    modeAllowed: boolean;
    wiringReady: boolean;
    policyCompliant: boolean;
    productionLiveCompliant: boolean;
    liveRequired: boolean;
    mockOverrideActive: boolean;
    mockOverrideReason: string | null;
    violations: string[];
    summary: string;
  };
};

@Injectable()
export class LlmControlPlaneService {
  private readonly env = loadAppEnv() as LlmControlPlaneEnvShape;

  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async getRuntimeSettings() {
    const record = await this.ensureSettingsRecord();
    return {
      persisted: this.serializePersisted(record),
      effective: this.toEffectiveSettings(record)
    };
  }

  async updateRuntimeSettings(dto: UpdateLlmRuntimeSettingsDto, context: TenantRequestContext) {
    const before = await this.ensureSettingsRecord();

    if (dto.promptVersion !== undefined) {
      const approved = dto.approvedPromptVersions ?? this.readStringArray(before.approvedPromptVersions);
      if (dto.promptVersion && !approved.includes(dto.promptVersion)) {
        throw new BadRequestException("prompt_version_not_approved");
      }
    }

    const updated = await prisma.llmAssistRuntimeSettings.update({
      where: { id: "default" },
      data: {
        ...(dto.enabled !== undefined ? { enabled: dto.enabled } : {}),
        ...(dto.mode !== undefined ? { mode: dto.mode as LlmRuntimeMode } : {}),
        ...(dto.promptVersion !== undefined ? { promptVersion: dto.promptVersion || null } : {}),
        ...(dto.approvedPromptVersions !== undefined ? { approvedPromptVersions: this.toJson(dto.approvedPromptVersions) } : {}),
        ...(dto.accountAssistEnabled !== undefined ? { accountAssistEnabled: dto.accountAssistEnabled } : {}),
        ...(dto.contactAssistEnabled !== undefined ? { contactAssistEnabled: dto.contactAssistEnabled } : {}),
        ...(dto.forceReviewOnUncertainty !== undefined ? { forceReviewOnUncertainty: dto.forceReviewOnUncertainty } : {}),
        ...(dto.maxInFlight !== undefined ? { maxInFlight: dto.maxInFlight } : {}),
        ...(dto.maxAttempts !== undefined ? { maxAttempts: dto.maxAttempts } : {}),
        ...(dto.perHourRunCap !== undefined ? { perHourRunCap: dto.perHourRunCap } : {}),
        ...(dto.dailyBudgetUsd !== undefined ? { dailyBudgetUsd: dto.dailyBudgetUsd } : {}),
        ...(dto.dailyTokenBudget !== undefined ? { dailyTokenBudget: dto.dailyTokenBudget } : {}),
        ...(dto.allowlistClientIds !== undefined ? { allowlistClientIds: this.toJson(dto.allowlistClientIds) } : {}),
        ...(dto.allowlistCampaignIds !== undefined ? { allowlistCampaignIds: this.toJson(dto.allowlistCampaignIds) } : {}),
        ...(dto.canaryPercent !== undefined ? { canaryPercent: dto.canaryPercent } : {}),
        ...(dto.freezeWrites !== undefined ? { freezeWrites: dto.freezeWrites } : {}),
        updatedBy: context.principalId ?? null
      }
    });

    await this.writeAuditEvent("llm_assist.runtime.settings.updated", before, updated, context);
    return {
      persisted: this.serializePersisted(updated),
      effective: this.toEffectiveSettings(updated)
    };
  }

  async enableLive(context: TenantRequestContext) {
    const before = await this.ensureSettingsRecord();
    const after = await prisma.llmAssistRuntimeSettings.update({
      where: { id: "default" },
      data: {
        enabled: true,
        mode: LlmRuntimeMode.live,
        updatedBy: context.principalId ?? null
      }
    });
    await this.writeAuditEvent("llm_assist.runtime.enabled.changed", before, after, context);
    return { persisted: this.serializePersisted(after), effective: this.toEffectiveSettings(after) };
  }

  async disableLive(context: TenantRequestContext) {
    const before = await this.ensureSettingsRecord();
    const after = await prisma.llmAssistRuntimeSettings.update({
      where: { id: "default" },
      data: {
        enabled: false,
        mode: LlmRuntimeMode.disabled,
        updatedBy: context.principalId ?? null
      }
    });
    await this.writeAuditEvent("llm_assist.runtime.disabled", before, after, context);
    return { persisted: this.serializePersisted(after), effective: this.toEffectiveSettings(after) };
  }

  async openKillSwitch(context: TenantRequestContext) {
    const before = await this.ensureSettingsRecord();
    const after = await prisma.llmAssistRuntimeSettings.update({
      where: { id: "default" },
      data: {
        killSwitchEnabled: true,
        updatedBy: context.principalId ?? null
      }
    });
    await this.writeAuditEvent("llm_assist.runtime.kill_switch.enabled", before, after, context);
    return { persisted: this.serializePersisted(after), effective: this.toEffectiveSettings(after) };
  }

  async clearKillSwitch(context: TenantRequestContext) {
    const before = await this.ensureSettingsRecord();
    const after = await prisma.llmAssistRuntimeSettings.update({
      where: { id: "default" },
      data: {
        killSwitchEnabled: false,
        updatedBy: context.principalId ?? null
      }
    });
    await this.writeAuditEvent("llm_assist.runtime.kill_switch.cleared", before, after, context);
    return { persisted: this.serializePersisted(after), effective: this.toEffectiveSettings(after) };
  }

  async selectPromptVersion(promptVersion: string, context: TenantRequestContext) {
    const before = await this.ensureSettingsRecord();
    const approved = this.readStringArray(before.approvedPromptVersions);
    if (!approved.includes(promptVersion)) {
      throw new BadRequestException("prompt_version_not_approved");
    }
    const after = await prisma.llmAssistRuntimeSettings.update({
      where: { id: "default" },
      data: {
        promptVersion,
        updatedBy: context.principalId ?? null
      }
    });
    await this.writeAuditEvent("llm_assist.runtime.prompt_version.changed", before, after, context);
    return { persisted: this.serializePersisted(after), effective: this.toEffectiveSettings(after) };
  }

  async getUsageSummary() {
    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setUTCHours(0, 0, 0, 0);
    const hourStart = new Date(now.getTime() - 60 * 60 * 1000);

    const [todayAgg, failuresByClass, lastHourCount] = await Promise.all([
      prisma.llmAssistExecution.aggregate({
        where: {
          createdAt: { gte: dayStart }
        },
        _sum: {
          inputTokens: true,
          outputTokens: true,
          totalTokens: true
        },
        _count: { _all: true }
      }),
      prisma.llmAssistExecution.groupBy({
        by: ["failureClass"],
        _count: { _all: true },
        where: {
          status: {
            in: [LlmAssistExecutionStatus.FAILED_RETRYABLE, LlmAssistExecutionStatus.FAILED_TERMINAL]
          },
          createdAt: { gte: dayStart }
        }
      }),
      prisma.llmAssistExecution.count({
        where: {
          createdAt: { gte: hourStart }
        }
      })
    ]);

    return {
      window: {
        dayStart: dayStart.toISOString(),
        hourStart: hourStart.toISOString(),
        observedAt: now.toISOString()
      },
      executionsToday: todayAgg._count._all,
      executionsLastHour: lastHourCount,
      tokenUsageToday: {
        inputTokens: todayAgg._sum.inputTokens ?? 0,
        outputTokens: todayAgg._sum.outputTokens ?? 0,
        totalTokens: todayAgg._sum.totalTokens ?? 0
      },
      failuresByClass: failuresByClass.map((entry) => ({
        failureClass: entry.failureClass,
        count: entry._count._all
      }))
    };
  }

  async getExecutionList(limit = 50) {
    const take = Math.min(Math.max(limit, 1), 200);
    return prisma.llmAssistExecution.findMany({
      orderBy: [{ createdAt: "desc" }],
      take
    });
  }

  async getExecutionDetail(executionId: string) {
    return prisma.llmAssistExecution.findUnique({
      where: { executionId }
    });
  }

  async isExecutionAllowed(input: {
    candidateType: "ACCOUNT" | "CONTACT";
    clientId?: string | null;
    campaignId?: string | null;
  }): Promise<{ allowed: boolean; reason?: string; settings: EffectiveLlmRuntimeSettings }> {
    const settings = await this.resolveEffectiveSettings();
    if (!settings.policy.policyCompliant || !settings.policy.modeAllowed) {
      return {
        allowed: false,
        reason: settings.policy.violations[0] ?? "llm_mode_policy_violation",
        settings
      };
    }

    if (settings.killSwitchEnabled) {
      return { allowed: false, reason: "kill_switch_enabled", settings };
    }
    if (!settings.laneRouting.laneEnabledByEnvironment.ASSIST_RESEARCH) {
      return { allowed: false, reason: "assist_lane_disabled_in_environment", settings };
    }
    if (!settings.laneRouting.laneEnabledByConfig.ASSIST_RESEARCH) {
      return { allowed: false, reason: "assist_lane_disabled", settings };
    }
    if (settings.laneRouting.laneKillSwitchByConfig.ASSIST_RESEARCH) {
      return { allowed: false, reason: "assist_lane_kill_switch_enabled", settings };
    }
    if (
      settings.laneRouting.rolloutPhase === "phase0_instrument_only" ||
      settings.laneRouting.rolloutPhase === "phase1_control_plane_split" ||
      settings.laneRouting.rolloutPhase === "phase2_composition_rollout"
    ) {
      return { allowed: false, reason: "assist_lane_rollout_phase_not_active", settings };
    }
    if (!settings.enabled || settings.mode === "disabled") {
      return { allowed: false, reason: "runtime_disabled", settings };
    }
    if (input.candidateType === "ACCOUNT" && !settings.accountAssistEnabled) {
      return { allowed: false, reason: "account_assist_disabled", settings };
    }
    if (input.candidateType === "CONTACT" && !settings.contactAssistEnabled) {
      return { allowed: false, reason: "contact_assist_disabled", settings };
    }

    if (settings.allowlistClientIds.length > 0 && (!input.clientId || !settings.allowlistClientIds.includes(input.clientId))) {
      return { allowed: false, reason: "client_not_allowlisted", settings };
    }
    if (settings.allowlistCampaignIds.length > 0 && (!input.campaignId || !settings.allowlistCampaignIds.includes(input.campaignId))) {
      return { allowed: false, reason: "campaign_not_allowlisted", settings };
    }

    const assistLaneAllowlist = settings.laneRouting.laneAllowlistByConfig.ASSIST_RESEARCH;
    if (assistLaneAllowlist.clientIds.length > 0 && (!input.clientId || !assistLaneAllowlist.clientIds.includes(input.clientId))) {
      return { allowed: false, reason: "assist_lane_client_not_allowlisted", settings };
    }
    if (
      assistLaneAllowlist.campaignIds.length > 0 &&
      (!input.campaignId || !assistLaneAllowlist.campaignIds.includes(input.campaignId))
    ) {
      return { allowed: false, reason: "assist_lane_campaign_not_allowlisted", settings };
    }

    if (settings.perHourRunCap && settings.perHourRunCap > 0) {
      const hourStart = new Date(Date.now() - 60 * 60 * 1000);
      const hourCount = await prisma.llmAssistExecution.count({
        where: { createdAt: { gte: hourStart } }
      });
      if (hourCount >= settings.perHourRunCap) {
        return { allowed: false, reason: "per_hour_run_cap_reached", settings };
      }
    }

    if (settings.dailyTokenBudget && settings.dailyTokenBudget > 0) {
      const dayStart = new Date();
      dayStart.setUTCHours(0, 0, 0, 0);
      const aggregate = await prisma.llmAssistExecution.aggregate({
        where: { createdAt: { gte: dayStart } },
        _sum: { totalTokens: true }
      });
      const used = aggregate._sum.totalTokens ?? 0;
      if (used >= settings.dailyTokenBudget) {
        return { allowed: false, reason: "daily_token_budget_exhausted", settings };
      }
    }

    return { allowed: true, settings };
  }

  async resolveEffectiveSettings(): Promise<EffectiveLlmRuntimeSettings> {
    const record = await this.ensureSettingsRecord();
    return this.toEffectiveSettings(record);
  }

  private async ensureSettingsRecord(): Promise<LlmAssistRuntimeSettings> {
    const existing = await prisma.llmAssistRuntimeSettings.findUnique({ where: { id: "default" } });
    if (existing) {
      return existing;
    }

    return prisma.llmAssistRuntimeSettings.create({
      data: {
        id: "default",
        enabled: this.env.LLM_ENABLED,
        mode: this.env.LLM_MODE as LlmRuntimeMode,
        provider: this.env.LLM_PROVIDER,
        primaryModelAlias: this.env.LLM_MODEL_ROUTING_ENABLED ? this.env.LLM_ASSIST_PRIMARY_MODEL : this.env.LLM_OPENAI_MODEL,
        primaryModelResolved: this.env.LLM_MODEL_ROUTING_ENABLED
          ? this.env.LLM_ASSIST_PRIMARY_MODEL
          : this.env.LLM_OPENAI_USE_SNAPSHOT && this.env.LLM_OPENAI_MODEL_SNAPSHOT?.trim()
            ? this.env.LLM_OPENAI_MODEL_SNAPSHOT.trim()
            : this.env.LLM_OPENAI_MODEL,
        fallbackEnabled: this.env.LLM_FALLBACK_ENABLED,
        fallbackModel: this.env.LLM_FALLBACK_MODEL,
        reasoningEffort: this.env.LLM_OPENAI_REASONING_EFFORT,
        maxOutputTokens: this.env.LLM_OPENAI_MAX_OUTPUT_TOKENS,
        promptVersion: this.env.LLM_OPENAI_PROMPT_CACHE_KEY ?? null,
        approvedPromptVersions: this.toJson([this.env.LLM_OPENAI_PROMPT_CACHE_KEY].filter((value): value is string => Boolean(value))),
        accountAssistEnabled: this.env.LLM_ASSIST_ACCOUNT_ENABLED,
        contactAssistEnabled: this.env.LLM_ASSIST_CONTACT_ENABLED,
        forceReviewOnUncertainty: this.env.LLM_ASSIST_FORCE_REVIEW_ON_UNCERTAINTY,
        maxInFlight: this.env.LLM_EXECUTION_MAX_IN_FLIGHT,
        maxAttempts: this.env.LLM_EXECUTION_MAX_ATTEMPTS,
        canaryEnabled: false,
        canaryPercent: 0,
        killSwitchEnabled: false
      }
    });
  }

  private toEffectiveSettings(record: LlmAssistRuntimeSettings): EffectiveLlmRuntimeSettings {
    const mode = (record.mode as "disabled" | "mock" | "live") ?? this.env.LLM_MODE;
    const policy = evaluateLlmModePolicy({
      env: this.env,
      domain: "assist",
      mode
    });
    const effectiveModelByLane = this.resolveEffectiveModelByLane();
    const rolloutPhase = this.env.LLM_TWO_LANE_ROUTING_PHASE;
    const rolloutPhaseDescription =
      rolloutPhase === "phase0_instrument_only"
        ? "Phase 0 — instrument only: collect effective-model telemetry with compatibility behavior."
        : rolloutPhase === "phase1_control_plane_split"
          ? "Phase 1 — control-plane split: lane routing contract is explicit while broad behavior remains stable."
          : rolloutPhase === "phase2_composition_rollout"
            ? "Phase 2 — composition rollout: composition lane primary routing is active and fallback is monitored."
            : "Phase 3 — assist rollout: assist lane primary routing is active with review/override quality monitoring.";
    const laneEnabledByEnvironment: Record<LlmRoutingLane, boolean> = {
      ASSIST_RESEARCH: this.env.APP_ENV !== "production" || this.env.LLM_PROD_ENABLE_ASSIST_LANE,
      COMPOSITION: this.env.APP_ENV !== "production" || this.env.LLM_PROD_ENABLE_COMPOSITION_LANE
    };
    const laneEnabledByConfig: Record<LlmRoutingLane, boolean> = {
      ASSIST_RESEARCH: this.env.LLM_ASSIST_LANE_ENABLED,
      COMPOSITION: this.env.LLM_COMPOSITION_LANE_ENABLED
    };
    const laneKillSwitchByConfig: Record<LlmRoutingLane, boolean> = {
      ASSIST_RESEARCH: this.env.LLM_ASSIST_LANE_KILL_SWITCH_ENABLED,
      COMPOSITION: this.env.LLM_COMPOSITION_LANE_KILL_SWITCH_ENABLED
    };
    const laneAllowlistByConfig: Record<LlmRoutingLane, { clientIds: string[]; campaignIds: string[] }> = {
      ASSIST_RESEARCH: {
        clientIds: this.readCsv(this.env.LLM_ASSIST_LANE_ALLOWLIST_CLIENT_IDS),
        campaignIds: this.readCsv(this.env.LLM_ASSIST_LANE_ALLOWLIST_CAMPAIGN_IDS)
      },
      COMPOSITION: {
        clientIds: this.readCsv(this.env.LLM_COMPOSITION_LANE_ALLOWLIST_CLIENT_IDS),
        campaignIds: this.readCsv(this.env.LLM_COMPOSITION_LANE_ALLOWLIST_CAMPAIGN_IDS)
      }
    };

    return {
      enabled: record.enabled,
      mode,
      laneRouting: {
        enabled: this.env.LLM_MODEL_ROUTING_ENABLED,
        rolloutPhase,
        rolloutPhaseDescription,
        lanes: {
          assist: "ASSIST_RESEARCH",
          composition: "COMPOSITION"
        },
        laneEnabledByEnvironment,
        laneEnabledByConfig,
        laneKillSwitchByConfig,
        laneAllowlistByConfig,
        effectiveModelByLane,
        reasoningEffortByLane: {
          ASSIST_RESEARCH: this.env.LLM_MODEL_ROUTING_ENABLED
            ? this.env.LLM_ASSIST_REASONING_EFFORT
            : this.env.LLM_OPENAI_REASONING_EFFORT,
          COMPOSITION: this.env.LLM_MODEL_ROUTING_ENABLED
            ? this.env.LLM_COMPOSITION_REASONING_EFFORT
            : this.env.LLM_OPENAI_REASONING_EFFORT
        },
        maxCostUsdPerRunByLane: {
          ASSIST_RESEARCH: this.env.LLM_ASSIST_MAX_COST_USD_PER_RUN,
          COMPOSITION: this.env.LLM_COMPOSITION_MAX_COST_USD_PER_RUN
        },
        routingLogEffectiveModel: this.env.LLM_ROUTING_LOG_EFFECTIVE_MODEL,
        routingEvalSamplingRate: this.env.LLM_ROUTING_EVAL_SAMPLING_RATE
      },
      killSwitchEnabled: record.killSwitchEnabled,
      promptVersion: record.promptVersion ?? this.env.LLM_OPENAI_PROMPT_CACHE_KEY ?? null,
      approvedPromptVersions: this.readStringArray(record.approvedPromptVersions),
      accountAssistEnabled: record.accountAssistEnabled,
      contactAssistEnabled: record.contactAssistEnabled,
      forceReviewOnUncertainty: record.forceReviewOnUncertainty,
      maxInFlight: record.maxInFlight ?? this.env.LLM_EXECUTION_MAX_IN_FLIGHT,
      maxAttempts: record.maxAttempts ?? this.env.LLM_EXECUTION_MAX_ATTEMPTS,
      perHourRunCap: record.perHourRunCap ?? null,
      dailyBudgetUsd: record.dailyBudgetUsd ?? null,
      dailyTokenBudget: record.dailyTokenBudget ?? null,
      allowlistClientIds: this.readStringArray(record.allowlistClientIds),
      allowlistCampaignIds: this.readStringArray(record.allowlistCampaignIds),
      canaryPercent: record.canaryPercent ?? 0,
      canaryWritable: false,
      freezeWrites: record.freezeWrites,
      policy: {
        domain: "assist",
        environment: policy.environment,
        allowedModes: policy.allowedModes,
        modeAllowed: policy.modeAllowed,
        wiringReady: policy.wiringReady,
        policyCompliant: policy.policyCompliant,
        productionLiveCompliant: policy.productionLiveCompliant,
        liveRequired: policy.liveRequired,
        mockOverrideActive: policy.mockOverrideActive,
        mockOverrideReason: policy.mockOverrideReason,
        violations: policy.violations,
        summary: policy.summary
      }
    };
  }

  private serializePersisted(record: LlmAssistRuntimeSettings) {
    return {
      ...record,
      approvedPromptVersions: this.readStringArray(record.approvedPromptVersions),
      allowlistClientIds: this.readStringArray(record.allowlistClientIds),
      allowlistCampaignIds: this.readStringArray(record.allowlistCampaignIds)
    };
  }

  private readStringArray(value: Prisma.JsonValue | null | undefined): string[] {
    if (!Array.isArray(value)) {
      return [];
    }
    return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  }

  private toJson(value: string[] | undefined): Prisma.InputJsonValue | undefined {
    if (!value) {
      return undefined;
    }
    return value as Prisma.InputJsonValue;
  }

  toRuntimeRecord() {
    return this.getRuntimeSettings();
  }

  private async writeAuditEvent(
    action: string,
    before: LlmAssistRuntimeSettings,
    after: LlmAssistRuntimeSettings,
    context: TenantRequestContext
  ) {
    await prisma.llmAssistRuntimeAuditEvent.create({
      data: {
        action,
        actorPrincipalId: context.principalId ?? null,
        actorPrincipalType: context.principalType ?? null,
        actorRole: context.role ?? null,
        requestId: context.requestId ?? null,
        beforeState: this.toJsonObject(this.serializePersisted(before)),
        afterState: this.toJsonObject(this.serializePersisted(after))
      }
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "llm_assist_runtime",
      entityId: "default",
      eventType: moduleScope("llm_control_plane", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        actor: {
          principalId: context.principalId ?? null,
          principalType: context.principalType ?? null,
          role: context.role ?? null,
          requestId: context.requestId ?? null
        },
        before: this.serializePersisted(before),
        after: this.serializePersisted(after)
      }
    });
  }

  private toJsonObject(value: Record<string, unknown>): Prisma.InputJsonValue {
    return value as Prisma.InputJsonValue;
  }

  private readCsv(raw: string | null | undefined): string[] {
    if (!raw || typeof raw !== "string") {
      return [];
    }
    return raw
      .split(",")
      .map((value) => value.trim())
      .filter((value) => value.length > 0);
  }

  private resolveEffectiveModelByLane(): Record<LlmRoutingLane, string> {
    if (this.env.LLM_MODEL_ROUTING_ENABLED) {
      return {
        ASSIST_RESEARCH: this.env.LLM_ASSIST_PRIMARY_MODEL,
        COMPOSITION: this.env.LLM_COMPOSITION_PRIMARY_MODEL
      };
    }

    const resolved = this.env.LLM_OPENAI_USE_SNAPSHOT && this.env.LLM_OPENAI_MODEL_SNAPSHOT?.trim()
      ? this.env.LLM_OPENAI_MODEL_SNAPSHOT.trim()
      : this.env.LLM_OPENAI_MODEL;
    return {
      ASSIST_RESEARCH: resolved,
      COMPOSITION: resolved
    };
  }
}

