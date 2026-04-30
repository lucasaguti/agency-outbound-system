import { randomUUID } from "node:crypto";
import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import {
  ContactCandidateStatus,
  LlmAssistCandidateType,
  LlmAssistExecutionStatus,
  LlmAssistFailureClass,
  LlmAssistStatus,
  prisma,
  type Prisma
} from "@repo/db";
import { type ProcessLlmAssistExecutionJobData } from "@repo/contracts";
import {
  enqueueLlmAssistExecution,
  enqueueLlmAssistExecutionWithDelay,
  llmAssistQueue
} from "../../common/queues/llm-assist.queue";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { LlmControlPlaneService } from "../llm-control-plane/llm-control-plane.service";
import { LLM_ASSIST_ADAPTER_TOKEN, type LlmAssistAdapter, type LlmAssistOutput } from "./adapters/llm-assist.adapter";
import { ListLlmReviewQueueDto } from "./dto/list-llm-review-queue.dto";
import { ListSendableSummaryDto } from "./dto/list-sendable-summary.dto";
import { OverrideLlmAssistDto } from "./dto/override-llm-assist.dto";
import { RunLlmAssistDto } from "./dto/run-llm-assist.dto";
import { LlmProviderConfigService } from "./llm-provider-config.service";
import { LlmAssistGuardrailPolicy } from "./policies/llm-assist-guardrail.policy";
import { RequiredFieldSupportPolicy } from "./policies/required-field-support.policy";

@Injectable()
export class IngestionLlmAssistService {
  private readonly logger = new Logger(IngestionLlmAssistService.name);

  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly llmControlPlaneService: LlmControlPlaneService,
    @Inject(LLM_ASSIST_ADAPTER_TOKEN)
    private readonly llmAssistAdapter: LlmAssistAdapter,
    private readonly llmProviderConfigService: LlmProviderConfigService,
    private readonly requiredFieldSupportPolicy: RequiredFieldSupportPolicy,
    private readonly llmAssistGuardrailPolicy: LlmAssistGuardrailPolicy
  ) {}

  async runAccountCandidate(candidateId: string, dto: RunLlmAssistDto, context: TenantRequestContext) {
    const candidate = await prisma.accountCandidate.findUnique({ where: { id: candidateId } });
    if (!candidate) {
      throw new NotFoundException("Account candidate not found");
    }

    return this.enqueueExecution("ACCOUNT", candidateId, dto, context);
  }

  async runContactCandidate(candidateId: string, dto: RunLlmAssistDto, context: TenantRequestContext) {
    const candidate = await prisma.contactCandidate.findUnique({ where: { id: candidateId } });
    if (!candidate) {
      throw new NotFoundException("Contact candidate not found");
    }

    return this.enqueueExecution("CONTACT", candidateId, dto, context);
  }

  async listReviewQueue(input: ListLlmReviewQueueDto) {
    const limit = typeof input.limit === "number" ? Math.min(Math.max(input.limit, 1), 300) : 150;
    const where = {
      llmAssistStatus: LlmAssistStatus.REVIEW_REQUIRED,
      ...(input.clientId ? { clientId: input.clientId } : {}),
      ...(input.campaignId ? { campaignId: input.campaignId } : {})
    };

    try {
      return await prisma.contactCandidate.findMany({
        where,
        include: {
          account: true,
          campaign: true,
          contactDiscoveryRun: true,
          linkedContact: true
        },
        orderBy: [{ updatedAt: "desc" }],
        take: limit
      });
    } catch (error) {
      this.logger.error(
        JSON.stringify({
          message: "llm_assist_review_queue_query_failed",
          stage: "with_relations",
          error: error instanceof Error ? error.message : String(error),
          filters: {
            clientId: input.clientId ?? null,
            campaignId: input.campaignId ?? null,
            limit
          }
        })
      );

      try {
        return await prisma.contactCandidate.findMany({
          where,
          orderBy: [{ updatedAt: "desc" }],
          take: limit
        });
      } catch (fallbackError) {
        this.logger.error(
          JSON.stringify({
            message: "llm_assist_review_queue_query_failed",
            stage: "fallback_base_query",
            error: fallbackError instanceof Error ? fallbackError.message : String(fallbackError)
          })
        );
        return [];
      }
    }
  }

  async listSendableSummary(input: ListSendableSummaryDto) {
    const limit = typeof input.limit === "number" ? Math.min(Math.max(input.limit, 1), 300) : 150;
    const contacts = await prisma.contact.findMany({
      where: {
        sendableStatus: "SENDABLE",
        ...(input.clientId ? { clientId: input.clientId } : {}),
        ...(input.campaignId
          ? {
              OR: [
                { handoffs: { some: { campaignId: input.campaignId } } },
                { sequenceEnrollments: { some: { campaignId: input.campaignId } } }
              ]
            }
          : {})
      },
      include: {
        account: true,
        client: true,
        _count: {
          select: {
            sequenceEnrollments: true,
            handoffs: true,
            threads: true
          }
        }
      },
      orderBy: [{ updatedAt: "desc" }],
      take: limit
    });

    return {
      summary: {
        totalSendable: contacts.length,
        byClient: contacts.reduce<Record<string, number>>((acc, contact) => {
          acc[contact.clientId] = (acc[contact.clientId] ?? 0) + 1;
          return acc;
        }, {})
      },
      contacts
    };
  }

  async getContactCandidateMergedView(candidateId: string) {
    const candidate = await prisma.contactCandidate.findUnique({
      where: { id: candidateId },
      include: {
        account: true,
        campaign: true,
        linkedContact: true,
        contactDiscoveryRun: true
      }
    });

    if (!candidate) {
      throw new NotFoundException("Contact candidate not found");
    }

    return {
      id: candidate.id,
      status: candidate.status,
      llmAssistStatus: candidate.llmAssistStatus,
      sourceBackedFacts: {
        firstName: candidate.firstName,
        lastName: candidate.lastName,
        buyerRoleClassification: candidate.buyerRoleClassification,
        email: candidate.email,
        location: candidate.location,
        accountId: candidate.accountId,
        sourceProvenance: candidate.sourceProvenance
      },
      inferredFields: {
        roleSuggested: candidate.llmRoleClassificationSuggested,
        fitScore: candidate.llmFitScore,
        summary: candidate.llmSummary,
        personalizationNotes: candidate.llmPersonalizationNotes,
        modelName: candidate.llmModelName,
        generatedAt: candidate.llmGeneratedAt,
        evidenceSummary: candidate.llmEvidenceSummary
      },
      supportStatus: {
        status: candidate.requiredFieldSupportStatus,
        summary: candidate.requiredFieldSupportSummary
      },
      recommendation: candidate.sendabilityRecommendation,
      reviewReasons: {
        reviewReason: candidate.reviewReason,
        rejectionReason: candidate.rejectionReason
      }
    };
  }

  async overrideContactCandidate(candidateId: string, dto: OverrideLlmAssistDto, context: TenantRequestContext) {
    const candidate = await prisma.contactCandidate.findUnique({ where: { id: candidateId } });
    if (!candidate) {
      throw new NotFoundException("Contact candidate not found");
    }
    if (candidate.llmAssistStatus !== LlmAssistStatus.REVIEW_REQUIRED) {
      throw new BadRequestException("Candidate is not in llm-assist review-required state");
    }

    if (dto.action === "approve") {
      const supported = candidate.requiredFieldSupportStatus === "SUPPORTED";
      const updated = await prisma.contactCandidate.update({
        where: { id: candidate.id },
        data: {
          llmAssistStatus: supported ? LlmAssistStatus.COMPLETED : LlmAssistStatus.REVIEW_REQUIRED,
          status: supported && candidate.status === ContactCandidateStatus.REVIEW_REQUIRED ? ContactCandidateStatus.VERIFIED : candidate.status,
          reviewReason: supported ? dto.reason ?? candidate.reviewReason : dto.reason ?? "override_approve_denied_unsupported"
        }
      });

      await this.writeEvent("contact_candidate", candidateId, "llm_assist_override_approved", context, {
        candidateId,
        supported,
        reason: updated.reviewReason
      });
      return updated;
    }

    const updated = await prisma.contactCandidate.update({
      where: { id: candidate.id },
      data: {
        llmAssistStatus: LlmAssistStatus.COMPLETED,
        status: ContactCandidateStatus.REJECTED,
        rejectionReason: dto.reason ?? "override_rejected",
        reviewReason: dto.reason ?? candidate.reviewReason
      }
    });

    await this.writeEvent("contact_candidate", candidateId, "llm_assist_override_rejected", context, {
      candidateId,
      reason: updated.rejectionReason
    });
    return updated;
  }

  async getExecution(executionId: string) {
    const execution = await prisma.llmAssistExecution.findUnique({
      where: { executionId }
    });
    if (!execution) {
      throw new NotFoundException("LLM assist execution not found");
    }
    return execution;
  }

  async processExecution(executionId: string) {
    const existing = await prisma.llmAssistExecution.findUnique({ where: { executionId } });
    if (!existing) {
      throw new NotFoundException("LLM assist execution not found");
    }

    if (
      existing.status === LlmAssistExecutionStatus.SUCCEEDED ||
      existing.status === LlmAssistExecutionStatus.REVIEW_REQUIRED ||
      existing.status === LlmAssistExecutionStatus.FAILED_TERMINAL ||
      existing.status === LlmAssistExecutionStatus.CANCELLED
    ) {
      return existing;
    }

    const attempts = existing.attemptNumber + 1;
    const now = new Date();
    const updated = await prisma.llmAssistExecution.update({
      where: { id: existing.id },
      data: {
        status: LlmAssistExecutionStatus.IN_PROGRESS,
        attemptNumber: attempts,
        startedAt: now,
        completedAt: null,
        failureClass: LlmAssistFailureClass.NONE,
        failureCode: null,
        retryEligible: false,
        nextRetryAt: null,
        errorMessageRedacted: null
      }
    });

    await this.writeExecutionEvent(updated.executionId, "execution_started", {
      executionId: updated.executionId,
      candidateType: updated.candidateType,
      candidateId: updated.candidateId,
      attemptNumber: attempts
    });
    this.logMetric("llm_assist_attempt_started_total", 1, {
      candidateType: updated.candidateType,
      attemptNumber: attempts
    });

    try {
      if (updated.candidateType === LlmAssistCandidateType.ACCOUNT) {
        await this.processAccountExecution(updated.executionId);
      } else {
        await this.processContactExecution(updated.executionId);
      }
      return this.getExecution(executionId);
    } catch (error) {
      const failure = this.classifyFailure(error);
      const retryEligible = failure.retryEligible && attempts < updated.maxAttempts;
      const delayMs = retryEligible ? this.computeRetryDelayMs(attempts) : 0;
      const nextRetryAt = retryEligible ? new Date(Date.now() + delayMs) : null;

      const failedStatus = retryEligible
        ? LlmAssistExecutionStatus.FAILED_RETRYABLE
        : LlmAssistExecutionStatus.FAILED_TERMINAL;

      await prisma.llmAssistExecution.update({
        where: { id: updated.id },
        data: {
          status: failedStatus,
          completedAt: new Date(),
          failureClass: failure.failureClass,
          failureCode: failure.failureCode,
          retryEligible,
          nextRetryAt,
          errorMessageRedacted: failure.message
        }
      });

      await this.writeExecutionEvent(updated.executionId, retryEligible ? "execution_failed_retryable" : "execution_failed_terminal", {
        executionId: updated.executionId,
        candidateType: updated.candidateType,
        candidateId: updated.candidateId,
        attemptNumber: attempts,
        failureClass: failure.failureClass,
        failureCode: failure.failureCode,
        retryEligible,
        retryDelayMs: delayMs
      });
      this.logMetric("llm_assist_execution_failed_total", 1, {
        candidateType: updated.candidateType,
        failureClass: failure.failureClass,
        retryEligible,
        attemptNumber: attempts
      });

      if (retryEligible) {
        const payload: ProcessLlmAssistExecutionJobData = {
          executionId: updated.executionId,
          candidateType: updated.candidateType === LlmAssistCandidateType.ACCOUNT ? "ACCOUNT" : "CONTACT",
          candidateId: updated.candidateId,
          enqueuedAt: new Date().toISOString(),
          correlationId: updated.clientRequestId ?? randomUUID()
        };
        await enqueueLlmAssistExecutionWithDelay(payload, delayMs);
        this.logMetric("llm_assist_retry_scheduled_total", 1, {
          candidateType: updated.candidateType,
          failureClass: failure.failureClass,
          delayMs,
          attemptNumber: attempts
        });
      } else {
        await this.markCandidateFailed(updated.candidateType, updated.candidateId, failure.message);
      }

      return this.getExecution(executionId);
    }
  }

  private async enqueueExecution(
    candidateType: "ACCOUNT" | "CONTACT",
    candidateId: string,
    dto: RunLlmAssistDto,
    context: TenantRequestContext
  ) {
    const candidateScope =
      candidateType === "ACCOUNT"
        ? await prisma.accountCandidate.findUnique({ where: { id: candidateId }, select: { clientId: true, campaignId: true } })
        : await prisma.contactCandidate.findUnique({ where: { id: candidateId }, select: { clientId: true, campaignId: true } });

    const runtimeGate = await this.llmControlPlaneService.isExecutionAllowed({
      candidateType,
      clientId: candidateScope?.clientId,
      campaignId: candidateScope?.campaignId
    });

    if (!runtimeGate.allowed) {
      const blockedExecution = await prisma.llmAssistExecution.create({
        data: {
          executionId: randomUUID(),
          assistRunId: randomUUID(),
          candidateType: candidateType === "ACCOUNT" ? LlmAssistCandidateType.ACCOUNT : LlmAssistCandidateType.CONTACT,
          candidateId,
          status: LlmAssistExecutionStatus.REVIEW_REQUIRED,
          provider: this.llmProviderConfigService.provider,
          modelAlias: this.llmProviderConfigService.modelAlias,
          modelResolved: this.llmProviderConfigService.resolveModel(),
          clientRequestId: context.requestId ?? randomUUID(),
          failureClass: LlmAssistFailureClass.BUSINESS,
          failureCode: runtimeGate.reason ?? "llm_control_plane_gate",
          reviewRequiredReason: `llm_control_plane_${runtimeGate.reason ?? "blocked"}`,
          errorMessageRedacted: `llm_control_plane_${runtimeGate.reason ?? "blocked"}`,
          promptVersion: runtimeGate.settings.promptVersion
        }
      });

      await this.markCandidateCircuitBlocked(
        blockedExecution.candidateType,
        blockedExecution.candidateId,
        `llm_control_plane_${runtimeGate.reason ?? "blocked"}`
      );
      await this.writeExecutionEvent(blockedExecution.executionId, "execution_control_plane_block", {
        executionId: blockedExecution.executionId,
        candidateType,
        candidateId,
        reason: runtimeGate.reason ?? "blocked"
      });

      return {
        executionId: blockedExecution.executionId,
        assistRunId: blockedExecution.assistRunId,
        status: blockedExecution.status,
        blocked: true,
        reason: runtimeGate.reason ?? "blocked"
      };
    }

    const circuitState = await this.evaluateCircuitState();

    if (circuitState.state === "OPEN") {
      const blockedExecution = await prisma.llmAssistExecution.create({
        data: {
          executionId: randomUUID(),
          assistRunId: randomUUID(),
          candidateType: candidateType === "ACCOUNT" ? LlmAssistCandidateType.ACCOUNT : LlmAssistCandidateType.CONTACT,
          candidateId,
          status: LlmAssistExecutionStatus.REVIEW_REQUIRED,
          provider: this.llmProviderConfigService.provider,
          modelAlias: this.llmProviderConfigService.modelAlias,
          modelResolved: this.llmProviderConfigService.resolveModel(),
          clientRequestId: context.requestId ?? randomUUID(),
          failureClass: LlmAssistFailureClass.CIRCUIT_OPEN,
          failureCode: "circuit_open",
          reviewRequiredReason: "llm_provider_circuit_open",
          errorMessageRedacted: "llm_provider_degraded_circuit_open"
        }
      });

      await this.markCandidateCircuitBlocked(blockedExecution.candidateType, blockedExecution.candidateId);
      await this.writeExecutionEvent(blockedExecution.executionId, "execution_circuit_open_block", {
        executionId: blockedExecution.executionId,
        candidateType,
        candidateId,
        failureCount: circuitState.failureCount,
        threshold: this.llmProviderConfigService.circuitBreakerFailureThreshold
      });
      this.logExecution("llm_assist.execution.circuit_open_block", {
        executionId: blockedExecution.executionId,
        candidateType,
        candidateId,
        failureCount: circuitState.failureCount,
        threshold: this.llmProviderConfigService.circuitBreakerFailureThreshold
      });
      this.logMetric("llm_assist_circuit_open_block_total", 1, {
        candidateType,
        failureCount: circuitState.failureCount
      });

      return {
        executionId: blockedExecution.executionId,
        assistRunId: blockedExecution.assistRunId,
        status: blockedExecution.status,
        circuitOpen: true
      };
    }

    const active = await prisma.llmAssistExecution.findFirst({
      where: {
        candidateType: candidateType === "ACCOUNT" ? LlmAssistCandidateType.ACCOUNT : LlmAssistCandidateType.CONTACT,
        candidateId,
        status: {
          in: [
            LlmAssistExecutionStatus.QUEUED,
            LlmAssistExecutionStatus.IN_PROGRESS,
            LlmAssistExecutionStatus.FAILED_RETRYABLE
          ]
        }
      },
      orderBy: [{ createdAt: "desc" }]
    });

    if (active) {
      this.logMetric("llm_assist_duplicate_trigger_total", 1, {
        candidateType,
        status: active.status
      });
      return {
        executionId: active.executionId,
        status: active.status,
        duplicateTrigger: true
      };
    }

    const counts = await llmAssistQueue.getJobCounts("waiting", "active", "delayed");
    const queueDepth = (counts.waiting ?? 0) + (counts.active ?? 0) + (counts.delayed ?? 0);
    if (queueDepth >= this.llmProviderConfigService.executionMaxQueueDepth) {
      throw new BadRequestException("llm_assist_queue_depth_exceeded");
    }

    const executionId = randomUUID();
    const assistRunId = randomUUID();
    const created = await prisma.llmAssistExecution.create({
      data: {
        executionId,
        assistRunId,
        candidateType: candidateType === "ACCOUNT" ? LlmAssistCandidateType.ACCOUNT : LlmAssistCandidateType.CONTACT,
        candidateId,
        status: LlmAssistExecutionStatus.QUEUED,
        attemptNumber: 0,
        maxAttempts: this.llmProviderConfigService.executionMaxAttempts,
        provider: this.llmProviderConfigService.provider,
        modelAlias: this.llmProviderConfigService.modelAlias,
        modelResolved: this.llmProviderConfigService.resolveModel(),
        clientRequestId: context.requestId ?? randomUUID(),
        promptVersion: runtimeGate.settings.promptVersion ?? this.llmProviderConfigService.promptCacheKey
      }
    });

    const payload: ProcessLlmAssistExecutionJobData = {
      executionId,
      candidateType,
      candidateId,
      enqueuedAt: new Date().toISOString(),
      correlationId: created.clientRequestId ?? randomUUID()
    };
    await enqueueLlmAssistExecution(payload);

    await this.writeExecutionEvent(executionId, "execution_queued", {
      executionId,
      assistRunId,
      candidateType,
      candidateId,
      dryRun: dto.dryRun ?? false,
      requestedBy: context.principalId ?? null
    });
    this.logMetric("llm_assist_execution_queued_total", 1, {
      candidateType,
      queueDepth,
      dryRun: dto.dryRun ?? false
    });
    this.logExecution("llm_assist.execution.queued", {
      executionId,
      assistRunId,
      candidateType,
      candidateId,
      queueDepth,
      dryRun: dto.dryRun ?? false
    });

    return {
      executionId,
      assistRunId,
      status: created.status,
      queued: true
    };
  }

  private async processAccountExecution(executionId: string): Promise<void> {
    const execution = await prisma.llmAssistExecution.findUnique({ where: { executionId } });
    if (!execution) {
      throw new NotFoundException("LLM assist execution not found");
    }

    const candidate = await prisma.accountCandidate.findUnique({ where: { id: execution.candidateId } });
    if (!candidate) {
      throw new NotFoundException("Account candidate not found");
    }

    const startedAt = execution.startedAt?.getTime() ?? Date.now();
    const output = await this.llmAssistAdapter.runAccountAssist({
      candidateId: candidate.id,
      accountName: candidate.accountName,
      websiteOrDomain: candidate.websiteOrDomain,
      geography: candidate.geography,
      accountType: candidate.accountType,
      industrySegment: candidate.industrySegment,
      sourceProvenance: this.readObject(candidate.sourceProvenance)
    });

    const guardrail = this.llmAssistGuardrailPolicy.evaluate({
      fitScore: output.fitScore,
      recommendationFlags: output.recommendationFlags,
      sourceProvenancePresent: Boolean(candidate.sourceProvenance)
    });

    const finalStatus =
      guardrail.status === "COMPLETED" ? LlmAssistExecutionStatus.SUCCEEDED : LlmAssistExecutionStatus.REVIEW_REQUIRED;

    await prisma.accountCandidate.update({
      where: { id: candidate.id },
      data: {
        llmFitScore: output.fitScore,
        llmSummary: output.summary,
        llmPersonalizationNotes: this.toJsonInput({ notes: output.personalizationNotes }),
        llmAssistStatus: guardrail.status === "COMPLETED" ? LlmAssistStatus.COMPLETED : LlmAssistStatus.REVIEW_REQUIRED,
        llmEvidenceSummary: this.toJsonInput(this.buildEvidenceSummary(output, { status: finalStatus })),
        llmModelName: output.modelName,
        llmGeneratedAt: new Date()
      }
    });

    const usage = this.readUsageFromMetadata(output.providerMetadata);
    await prisma.llmAssistExecution.update({
      where: { id: execution.id },
      data: {
        status: finalStatus,
        completedAt: new Date(),
        latencyMs: Date.now() - startedAt,
        providerResponseId: this.readString(output.providerMetadata?.responseId),
        providerRequestId: this.readString(output.providerMetadata?.requestId),
        fallbackUsed: Boolean(output.providerMetadata?.fallbackUsed),
        reviewRequiredReason: guardrail.reason ?? null,
        failureClass: LlmAssistFailureClass.NONE,
        inputTokens: usage.inputTokens,
        cachedInputTokens: usage.cachedInputTokens,
        outputTokens: usage.outputTokens,
        reasoningTokens: usage.reasoningTokens,
        totalTokens: usage.totalTokens
      }
    });

    await this.writeEvent(
      "account_candidate",
      candidate.id,
      guardrail.status === "COMPLETED" ? "llm_assist_completed" : "llm_assist_review_required",
      { principalType: "operator", requestId: execution.clientRequestId ?? undefined },
      {
        candidateId: candidate.id,
        reason: guardrail.reason,
        fitScore: output.fitScore,
        rawOutcome: output.rawOutcome,
        providerMetadata: output.providerMetadata,
        executionId
      }
    );

    this.logExecution("llm_assist.execution.succeeded", {
      executionId,
      candidateType: "ACCOUNT",
      candidateId: candidate.id,
      status: finalStatus,
      fitScore: output.fitScore,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      reasoningTokens: usage.reasoningTokens,
      fallbackUsed: Boolean(output.providerMetadata?.fallbackUsed)
    });
    this.logMetric("llm_assist_execution_completed_total", 1, {
      candidateType: "ACCOUNT",
      status: finalStatus,
      fallbackUsed: Boolean(output.providerMetadata?.fallbackUsed)
    });
    this.logMetric("llm_assist_execution_latency_ms", Date.now() - startedAt, {
      candidateType: "ACCOUNT",
      status: finalStatus
    });
    this.logMetric("llm_assist_tokens_total", usage.totalTokens ?? 0, {
      candidateType: "ACCOUNT",
      model: output.modelName
    });
  }

  private async processContactExecution(executionId: string): Promise<void> {
    const execution = await prisma.llmAssistExecution.findUnique({ where: { executionId } });
    if (!execution) {
      throw new NotFoundException("LLM assist execution not found");
    }

    const candidate = await prisma.contactCandidate.findUnique({ where: { id: execution.candidateId } });
    if (!candidate) {
      throw new NotFoundException("Contact candidate not found");
    }

    const startedAt = execution.startedAt?.getTime() ?? Date.now();
    const output = await this.llmAssistAdapter.runContactAssist({
      candidateId: candidate.id,
      firstName: candidate.firstName,
      lastName: candidate.lastName,
      buyerRoleClassification: candidate.buyerRoleClassification,
      email: candidate.email,
      location: candidate.location,
      sourceProvenance: this.readObject(candidate.sourceProvenance)
    });

    const support = this.requiredFieldSupportPolicy.evaluateContact({
      accountId: candidate.accountId,
      geography: candidate.location,
      contactName: [candidate.firstName, candidate.lastName].filter(Boolean).join(" "),
      buyerRoleClassification: candidate.buyerRoleClassification,
      email: candidate.email,
      accountLinkConfidence: candidate.accountLinkConfidence,
      sourceProvenancePresent: Boolean(candidate.sourceProvenance),
      llmSuggestedRole: output.suggestedRoleClassification
    });

    const guardrail = this.llmAssistGuardrailPolicy.evaluate({
      fitScore: output.fitScore,
      recommendationFlags: output.recommendationFlags,
      sourceProvenancePresent: Boolean(candidate.sourceProvenance)
    });

    const llmAssistStatus =
      support.status === "SUPPORTED" && guardrail.status === "COMPLETED"
        ? LlmAssistStatus.COMPLETED
        : LlmAssistStatus.REVIEW_REQUIRED;
    const executionStatus =
      llmAssistStatus === LlmAssistStatus.COMPLETED ? LlmAssistExecutionStatus.SUCCEEDED : LlmAssistExecutionStatus.REVIEW_REQUIRED;

    await prisma.contactCandidate.update({
      where: { id: candidate.id },
      data: {
        llmRoleClassificationSuggested: output.suggestedRoleClassification,
        llmFitScore: output.fitScore,
        llmSummary: output.summary,
        llmPersonalizationNotes: this.toJsonInput({ notes: output.personalizationNotes }),
        llmAssistStatus,
        llmEvidenceSummary: this.toJsonInput(this.buildEvidenceSummary(output, { status: executionStatus })),
        llmModelName: output.modelName,
        llmGeneratedAt: new Date(),
        requiredFieldSupportStatus: support.status,
        requiredFieldSupportSummary: this.toJsonInput({
          unsupportedFields: support.unsupportedFields,
          inferredOnlyFields: support.inferredOnlyFields,
          reason: support.reason
        }),
        ...(support.status !== "SUPPORTED"
          ? {
              status: ContactCandidateStatus.REVIEW_REQUIRED,
              reviewReason: support.reason ?? guardrail.reason ?? "llm_assist_review_required"
            }
          : {})
      }
    });

    const usage = this.readUsageFromMetadata(output.providerMetadata);
    await prisma.llmAssistExecution.update({
      where: { id: execution.id },
      data: {
        status: executionStatus,
        completedAt: new Date(),
        latencyMs: Date.now() - startedAt,
        providerResponseId: this.readString(output.providerMetadata?.responseId),
        providerRequestId: this.readString(output.providerMetadata?.requestId),
        fallbackUsed: Boolean(output.providerMetadata?.fallbackUsed),
        reviewRequiredReason: support.reason ?? guardrail.reason ?? null,
        failureClass: LlmAssistFailureClass.NONE,
        inputTokens: usage.inputTokens,
        cachedInputTokens: usage.cachedInputTokens,
        outputTokens: usage.outputTokens,
        reasoningTokens: usage.reasoningTokens,
        totalTokens: usage.totalTokens
      }
    });

    await this.writeEvent(
      "contact_candidate",
      candidate.id,
      llmAssistStatus === LlmAssistStatus.COMPLETED ? "llm_assist_completed" : "llm_assist_review_required",
      { principalType: "operator", requestId: execution.clientRequestId ?? undefined },
      {
        candidateId: candidate.id,
        supportStatus: support.status,
        guardrailStatus: guardrail.status,
        reason: support.reason ?? guardrail.reason,
        fitScore: output.fitScore,
        rawOutcome: output.rawOutcome,
        providerMetadata: output.providerMetadata,
        executionId
      }
    );

    this.logExecution("llm_assist.execution.completed", {
      executionId,
      candidateType: "CONTACT",
      candidateId: candidate.id,
      status: executionStatus,
      fitScore: output.fitScore,
      supportStatus: support.status,
      guardrailStatus: guardrail.status,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      reasoningTokens: usage.reasoningTokens,
      fallbackUsed: Boolean(output.providerMetadata?.fallbackUsed)
    });
    this.logMetric("llm_assist_execution_completed_total", 1, {
      candidateType: "CONTACT",
      status: executionStatus,
      fallbackUsed: Boolean(output.providerMetadata?.fallbackUsed)
    });
    this.logMetric("llm_assist_execution_latency_ms", Date.now() - startedAt, {
      candidateType: "CONTACT",
      status: executionStatus
    });
    this.logMetric("llm_assist_tokens_total", usage.totalTokens ?? 0, {
      candidateType: "CONTACT",
      model: output.modelName
    });
  }

  private classifyFailure(error: unknown): {
    failureClass: LlmAssistFailureClass;
    failureCode: string;
    retryEligible: boolean;
    message: string;
  } {
    const message = this.redactSensitiveText(error instanceof Error ? error.message : String(error));
    const lower = message.toLowerCase();

    if (lower.includes("rate") || lower.includes("429")) {
      return {
        failureClass: LlmAssistFailureClass.RATE_LIMIT,
        failureCode: "provider_rate_limited",
        retryEligible: true,
        message
      };
    }
    if (lower.includes("timeout") || lower.includes("abort")) {
      return {
        failureClass: LlmAssistFailureClass.TIMEOUT,
        failureCode: "provider_timeout",
        retryEligible: true,
        message
      };
    }
    if (lower.includes("invalid_llm_output") || lower.includes("schema")) {
      return {
        failureClass: LlmAssistFailureClass.SCHEMA,
        failureCode: "llm_output_schema_invalid",
        retryEligible: false,
        message
      };
    }
    if (lower.includes("api key") || lower.includes("unauthorized") || lower.includes("forbidden")) {
      return {
        failureClass: LlmAssistFailureClass.AUTH,
        failureCode: "provider_auth_failed",
        retryEligible: false,
        message
      };
    }
    if (lower.includes("network") || lower.includes("connect") || lower.includes("dns") || lower.includes("socket")) {
      return {
        failureClass: LlmAssistFailureClass.NETWORK,
        failureCode: "provider_network_failure",
        retryEligible: true,
        message
      };
    }

    return {
      failureClass: LlmAssistFailureClass.INTERNAL,
      failureCode: "llm_execution_internal_error",
      retryEligible: true,
      message
    };
  }

  private computeRetryDelayMs(attemptNumber: number): number {
    const base = this.llmProviderConfigService.executionRetryBaseMs;
    const cap = this.llmProviderConfigService.executionRetryMaxMs;
    const exponential = Math.min(cap, Math.floor(base * 2 ** Math.max(0, attemptNumber - 1)));

    if (!this.llmProviderConfigService.executionRetryJitter) {
      return exponential;
    }
    const jitterFactor = 0.6 + Math.random() * 0.8;
    return Math.max(base, Math.floor(exponential * jitterFactor));
  }

  private async markCandidateFailed(candidateType: LlmAssistCandidateType, candidateId: string, reason: string): Promise<void> {
    if (candidateType === LlmAssistCandidateType.ACCOUNT) {
      await prisma.accountCandidate.update({
        where: { id: candidateId },
        data: {
          llmAssistStatus: LlmAssistStatus.FAILED,
          llmEvidenceSummary: this.toJsonInput({ error: reason })
        }
      });
      return;
    }

    await prisma.contactCandidate.update({
      where: { id: candidateId },
      data: {
        llmAssistStatus: LlmAssistStatus.FAILED,
        status: ContactCandidateStatus.REVIEW_REQUIRED,
        reviewReason: reason,
        llmEvidenceSummary: this.toJsonInput({ error: reason })
      }
    });
  }

  private async markCandidateCircuitBlocked(
    candidateType: LlmAssistCandidateType,
    candidateId: string,
    reason = "llm_provider_circuit_open"
  ): Promise<void> {
    if (candidateType === LlmAssistCandidateType.ACCOUNT) {
      await prisma.accountCandidate.update({
        where: { id: candidateId },
        data: {
          llmAssistStatus: LlmAssistStatus.REVIEW_REQUIRED,
          llmEvidenceSummary: this.toJsonInput({
            reason
          })
        }
      });
      return;
    }

    await prisma.contactCandidate.update({
      where: { id: candidateId },
      data: {
        llmAssistStatus: LlmAssistStatus.REVIEW_REQUIRED,
        status: ContactCandidateStatus.REVIEW_REQUIRED,
        reviewReason: reason,
        llmEvidenceSummary: this.toJsonInput({
          reason
        })
      }
    });
  }

  private async evaluateCircuitState(): Promise<{ state: "CLOSED" | "OPEN" | "HALF_OPEN"; failureCount: number }> {
    if (!this.llmProviderConfigService.circuitBreakerEnabled) {
      return { state: "CLOSED", failureCount: 0 };
    }

    const threshold = this.llmProviderConfigService.circuitBreakerFailureThreshold;
    const windowMs = this.llmProviderConfigService.circuitBreakerWindowMs;
    const openMs = this.llmProviderConfigService.circuitBreakerOpenMs;
    const windowStart = new Date(Date.now() - windowMs);

    const failures = await prisma.llmAssistExecution.findMany({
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
      take: threshold + 5
    });

    if (failures.length < threshold) {
      return { state: "CLOSED", failureCount: failures.length };
    }

    const mostRecentFailure = failures[0];
    const elapsed = mostRecentFailure ? Date.now() - mostRecentFailure.createdAt.getTime() : Number.POSITIVE_INFINITY;
    if (elapsed < openMs) {
      return { state: "OPEN", failureCount: failures.length };
    }

    return { state: "HALF_OPEN", failureCount: failures.length };
  }

  private logExecution(event: string, payload: Record<string, unknown>) {
    // eslint-disable-next-line no-console
    console.log(
      JSON.stringify({
        service: "api",
        event,
        timestamp: new Date().toISOString(),
        ...payload
      })
    );
  }

  private logMetric(name: string, value: number, labels: Record<string, unknown>) {
    this.logExecution("llm_assist.metric", {
      metric: name,
      value,
      labels
    });
  }

  private redactSensitiveText(input: string): string {
    const compact = input.slice(0, 500);
    return compact
      .replace(/sk-[a-zA-Z0-9_-]{8,}/g, "sk-***")
      .replace(/Bearer\s+[a-zA-Z0-9._-]+/gi, "Bearer ***")
      .replace(/api[_-]?key\s*[:=]\s*[^\s,;]+/gi, "api_key=***");
  }

  private async writeExecutionEvent(executionId: string, action: string, payload: Record<string, unknown>): Promise<void> {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "llm_assist_execution",
      entityId: executionId,
      eventType: moduleScope("ingestion_llm_assist", action),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: payload
    });
  }

  private readString(value: unknown): string | null {
    return typeof value === "string" && value.trim().length > 0 ? value : null;
  }

  private readUsageFromMetadata(metadata: Record<string, unknown> | undefined): {
    inputTokens: number | null;
    cachedInputTokens: number | null;
    outputTokens: number | null;
    reasoningTokens: number | null;
    totalTokens: number | null;
  } {
    const read = (value: unknown): number | null =>
      typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : null;
    return {
      inputTokens: read(metadata?.inputTokens),
      cachedInputTokens: read(metadata?.cachedInputTokens),
      outputTokens: read(metadata?.outputTokens),
      reasoningTokens: read(metadata?.reasoningTokens),
      totalTokens: read(metadata?.totalTokens)
    };
  }

  private async writeEvent(
    entityType: "account_candidate" | "contact_candidate",
    entityId: string,
    eventName:
      | "llm_assist_started"
      | "llm_assist_completed"
      | "llm_assist_failed"
      | "llm_assist_review_required"
      | "llm_assist_override_approved"
      | "llm_assist_override_rejected",
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType,
      entityId,
      eventType: moduleScope("ingestion_llm_assist", eventName),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        context,
        payload
      }
    });
  }

  private readObject(value: unknown): Record<string, unknown> | undefined {
    if (value && typeof value === "object") {
      return value as Record<string, unknown>;
    }
    return undefined;
  }

  private toJsonInput(value: Record<string, unknown> | undefined): Prisma.InputJsonValue | undefined {
    if (!value) {
      return undefined;
    }
    return value as Prisma.InputJsonValue;
  }

  private buildEvidenceSummary(
    output: LlmAssistOutput,
    context?: { status?: LlmAssistExecutionStatus }
  ): Record<string, unknown> {
    const providerMetadata = output.providerMetadata ?? {};
    const lane = this.readString(providerMetadata.lane) ?? this.llmProviderConfigService.laneDefinitions.assist;
    const domain = this.readString(providerMetadata.domain) ?? "assist_research_ingestion";
    const effectiveModel = this.readString(providerMetadata.effectiveModel) ?? output.modelName ?? this.llmProviderConfigService.resolveModel();
    const promptVersion = this.readString(providerMetadata.promptVersion);
    const runtimeContractVersion = this.readString(providerMetadata.runtimeContractVersion);
    const runOutcome = output.rawOutcome ?? null;
    const reviewRequired = context?.status === LlmAssistExecutionStatus.REVIEW_REQUIRED;

    return {
      ...(output.evidenceSummary ?? {}),
      lane,
      domain,
      effectiveModel,
      ...(promptVersion ? { promptVersion } : {}),
      ...(runtimeContractVersion ? { runtimeContractVersion } : {}),
      runOutcome,
      ...(context?.status ? { runStatus: context.status } : {}),
      reviewRequired,
      providerMetadata
    };
  }
}

