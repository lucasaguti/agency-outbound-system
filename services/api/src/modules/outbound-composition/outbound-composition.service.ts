import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { EventSource, Prisma, prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CandidateCompositionService } from "./candidate-composition.service";
import { CompositionArtifactService } from "./composition-artifact.service";
import { CompositionContextResolverService } from "./composition-context-resolver.service";

@Injectable()
export class OutboundCompositionService {
  constructor(
    private readonly contextResolver: CompositionContextResolverService,
    private readonly candidateComposition: CandidateCompositionService,
    private readonly artifactService: CompositionArtifactService
  ) {}

  async listRuns(
    input: {
      campaignId?: string;
      sequenceEnrollmentId?: string;
      status?: string;
      compositionMode?: string;
      providerName?: string;
      fallbackUsed?: boolean;
      reviewRequired?: boolean;
      createdFrom?: string;
      createdTo?: string;
      limit?: number;
    },
    context: TenantRequestContext
  ) {
    if (input.campaignId) {
      await this.assertCampaignReadable(input.campaignId, context);
    }

    return this.artifactService.listRuns(input);
  }

  async getRun(runId: string, context: TenantRequestContext) {
    const run = await this.artifactService.getRun(runId);
    this.assertClientReadable(run.campaign.clientId, context);
    return run;
  }

  async getRunHistory(runId: string, context: TenantRequestContext, limit?: number) {
    const run = await this.artifactService.getRun(runId);
    this.assertClientReadable(run.campaign.clientId, context);
    return this.artifactService.listRunHistory(runId, limit ?? 20);
  }

  async getContextEnvelope(input: { sequenceEnrollmentId: string; stepNumber: number }, context: TenantRequestContext) {
    const envelope = await this.contextResolver.resolveEnrollmentStepContext(input.sequenceEnrollmentId, input.stepNumber);
    const campaign = await prisma.campaign.findUnique({
      where: { id: envelope.campaignContext.campaignId },
      select: { clientId: true }
    });

    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    this.assertClientReadable(campaign.clientId, context);
    return envelope;
  }

  async ensureArtifactForEnrollmentStep(
    input: { sequenceEnrollmentId: string; stepNumber: number; forceRerun?: boolean },
    context: TenantRequestContext
  ) {
    const envelope = await this.getContextEnvelope(input, context);
    const saved = await this.composeFromEnvelope(input, envelope);

    return {
      ...saved,
      envelope
    };
  }

  async ensureArtifactForEnrollmentStepWorker(input: {
    sequenceEnrollmentId: string;
    stepNumber: number;
    forceRerun?: boolean;
  }) {
    const envelope = await this.contextResolver.resolveEnrollmentStepContext(input.sequenceEnrollmentId, input.stepNumber);
    const saved = await this.composeFromEnvelope(input, envelope);

    return {
      ...saved,
      envelope
    };
  }

  async previewComposition(input: {
    sequenceEnrollmentId: string;
    stepNumber: number;
    forceRerun?: boolean;
  }) {
    const envelope = await this.contextResolver.resolveEnrollmentStepContext(input.sequenceEnrollmentId, input.stepNumber);
    const result = await this.candidateComposition.composeForEnrollmentStep({
      sequenceEnrollmentId: input.sequenceEnrollmentId,
      campaignId: envelope.campaignContext.campaignId,
      stepNumber: envelope.systemContext.stepNumber,
      envelope,
      forceRerun: input.forceRerun
    });

    return {
      mode: result.mode,
      reused: result.reused,
      runId: result.run.id,
      artifactId: result.artifact.id,
      providerName: result.run.providerName,
      providerModel: result.run.providerModel,
      promptVersion: result.run.promptVersion,
      fallbackReason: result.run.fallbackReason,
      reviewReason: result.run.reviewReason,
      warnings: result.artifact.compositionWarnings,
      factUsageSummary: result.artifact.factUsageSummary,
      tokenUsagePrompt: result.artifact.tokenUsagePrompt,
      tokenUsageCompletion: result.artifact.tokenUsageCompletion,
      latencyMs: result.artifact.latencyMs,
      envelope: {
        runId: envelope.systemContext.runId,
        stepNumber: envelope.systemContext.stepNumber,
        promptVersion: envelope.systemContext.promptVersion,
        schemaVersion: envelope.systemContext.schemaVersion,
        compositionMode: envelope.systemContext.compositionMode
      },
      rendered: {
        subject: result.artifact.subjectRendered,
        body: result.artifact.bodyRendered
      }
    };
  }

  async createDraftPromptRun(
    input: {
      runId: string;
      promptSnapshotHash: string;
      approvalRequired: boolean;
      riskTriggerFlags?: string[];
    },
    context: TenantRequestContext
  ) {
    this.assertAdminWriteAccess(context);
    const run = await this.artifactService.getRun(input.runId);
    this.assertClientReadable(run.campaign.clientId, context);
    return this.artifactService.createDraftPromptRun(input);
  }

  async markRunApprovedForExecution(
    input: {
      runId: string;
      approvedBy: string;
      approvalReason: string;
      currentPromptSnapshotHash: string;
    },
    context: TenantRequestContext
  ) {
    this.assertAdminWriteAccess(context);
    const run = await this.artifactService.getRun(input.runId);
    this.assertClientReadable(run.campaign.clientId, context);
    return this.artifactService.markRunApprovedForExecution(input);
  }

  async markRunRejectedPreExecution(
    input: {
      runId: string;
      rejectedBy: string;
      approvalReason: string;
      currentPromptSnapshotHash: string;
    },
    context: TenantRequestContext
  ) {
    this.assertAdminWriteAccess(context);
    const run = await this.artifactService.getRun(input.runId);
    this.assertClientReadable(run.campaign.clientId, context);
    return this.artifactService.markRunRejectedPreExecution(input);
  }

  async markRunExecuted(
    input: { runId: string; currentPromptSnapshotHash: string },
    context: TenantRequestContext
  ) {
    this.assertAdminWriteAccess(context);
    const run = await this.artifactService.getRun(input.runId);
    this.assertClientReadable(run.campaign.clientId, context);
    return this.artifactService.markRunExecuted(input);
  }

  async previewPromptRun(runId: string, context: TenantRequestContext) {
    const run = await this.artifactService.getRun(runId);
    this.assertClientReadable(run.campaign.clientId, context);

    const envelope = await this.contextResolver.resolveEnrollmentStepContext(run.sequenceEnrollmentId, run.stepNumber);

    await this.writePreExecutionEvent({
      run,
      eventType: "outbound_composition.prompt_draft_created",
      context,
      payload: {
        action: "preview_prompt",
        source: "api",
        resolvedContextSummary: {
          sequenceEnrollmentId: run.sequenceEnrollmentId,
          stepNumber: run.stepNumber,
          resolutionSource: envelope.stepContext.resolutionSource,
          selectedTemplateId: envelope.stepContext.selectedTemplateId,
          sequencePresetId: envelope.stepContext.sequencePresetId,
          contactId: envelope.candidateContext.contactId,
          accountId: envelope.candidateContext.accountId,
          personalizationRichness: envelope.candidateContext.personalizationRichness
        }
      }
    });

    return {
      runId: run.id,
      campaignId: run.campaignId,
      sequenceEnrollmentId: run.sequenceEnrollmentId,
      preExecutionStatus: run.preExecutionStatus,
      approvalRequired: run.approvalRequired,
      riskTriggerFlags: Array.isArray(run.riskTriggerFlags) ? run.riskTriggerFlags.map((entry) => String(entry)) : [],
      promptSnapshotHash: run.promptSnapshotHash,
      promptMetadata: {
        promptVersion: run.promptVersion,
        schemaVersion: run.schemaVersion,
        compositionMode: run.compositionMode,
        providerName: run.providerName,
        providerModel: run.providerModel
      },
      resolvedContextSummary: {
        campaignId: envelope.campaignContext.campaignId,
        clientId: run.campaign.clientId,
        offerProfileId: envelope.campaignContext.offerProfileId,
        clientProfileId: envelope.campaignContext.clientProfileId,
        selectedTemplateId: envelope.stepContext.selectedTemplateId,
        resolutionSource: envelope.stepContext.resolutionSource,
        personalizationRichness: envelope.candidateContext.personalizationRichness,
        contactId: envelope.candidateContext.contactId,
        accountId: envelope.candidateContext.accountId
      },
      constraints: envelope.safetyContext,
      timelineHint: {
        entityType: "outbound_composition",
        entityId: run.sequenceEnrollmentId
      }
    };
  }

  async approvePreExecutionRun(
    input: { runId: string; approvalReason: string; currentPromptSnapshotHash: string },
    context: TenantRequestContext
  ) {
    this.assertAdminWriteAccess(context);
    const run = await this.artifactService.getRun(input.runId);
    this.assertClientReadable(run.campaign.clientId, context);

    const approvalReason = this.assertReason(input.approvalReason, "approval_reason_required");
    const currentPromptSnapshotHash = this.assertReason(
      input.currentPromptSnapshotHash,
      "prompt_snapshot_hash_required"
    );

    try {
      const updatedRun = await this.artifactService.markRunApprovedForExecution({
        runId: input.runId,
        approvedBy: this.resolveActor(context),
        approvalReason,
        currentPromptSnapshotHash
      });

      await this.writePreExecutionEvent({
        run: updatedRun,
        eventType: "outbound_composition.prompt_pre_execution_approved",
        context,
        payload: {
          action: "approve_pre_execution",
          source: "api"
        }
      });

      return updatedRun;
    } catch (error) {
      throw this.toPreExecutionError(error);
    }
  }

  async rejectPreExecutionRun(
    input: { runId: string; approvalReason: string; currentPromptSnapshotHash: string },
    context: TenantRequestContext
  ) {
    this.assertAdminWriteAccess(context);
    const run = await this.artifactService.getRun(input.runId);
    this.assertClientReadable(run.campaign.clientId, context);

    const approvalReason = this.assertReason(input.approvalReason, "rejection_reason_required");
    const currentPromptSnapshotHash = this.assertReason(
      input.currentPromptSnapshotHash,
      "prompt_snapshot_hash_required"
    );

    try {
      const updatedRun = await this.artifactService.markRunRejectedPreExecution({
        runId: input.runId,
        rejectedBy: this.resolveActor(context),
        approvalReason,
        currentPromptSnapshotHash
      });

      await this.writePreExecutionEvent({
        run: updatedRun,
        eventType: "outbound_composition.prompt_pre_execution_rejected",
        context,
        payload: {
          action: "reject_pre_execution",
          source: "api"
        }
      });

      return updatedRun;
    } catch (error) {
      throw this.toPreExecutionError(error);
    }
  }

  async executeApprovedRun(
    input: { runId: string; currentPromptSnapshotHash: string },
    context: TenantRequestContext
  ) {
    this.assertAdminWriteAccess(context);
    const run = await this.artifactService.getRun(input.runId);
    this.assertClientReadable(run.campaign.clientId, context);

    const currentPromptSnapshotHash = this.assertReason(
      input.currentPromptSnapshotHash,
      "prompt_snapshot_hash_required"
    );

    try {
      const updatedRun = await this.artifactService.markRunExecuted({
        runId: input.runId,
        currentPromptSnapshotHash
      });

      await this.writePreExecutionEvent({
        run: updatedRun,
        eventType: "outbound_composition.execution_started",
        context,
        payload: {
          action: "execute_approved",
          source: "api"
        }
      });

      return {
        run: updatedRun,
        executionStarted: true
      };
    } catch (error) {
      throw this.toPreExecutionError(error);
    }
  }

  async retryRun(
    runId: string,
    input: { reason: string; forceRerun?: boolean; useLatestPromptVersion?: boolean; regenerateContext?: boolean },
    context: TenantRequestContext
  ) {
    this.assertAdminWriteAccess(context);

    const run = await this.artifactService.getRun(runId);
    this.assertClientReadable(run.campaign.clientId, context);

    const resolved = await this.contextResolver.resolveEnrollmentStepContext(run.sequenceEnrollmentId, run.stepNumber);
    if (!input.useLatestPromptVersion) {
      resolved.systemContext.promptVersion = run.promptVersion ?? resolved.systemContext.promptVersion;
    }

    const result = await this.candidateComposition.composeForEnrollmentStep({
      sequenceEnrollmentId: run.sequenceEnrollmentId,
      campaignId: run.campaignId,
      stepNumber: run.stepNumber,
      envelope: resolved,
      forceRerun: input.forceRerun ?? true
    });

    await this.writeWorkbenchEvent(run.sequenceEnrollmentId, "retry_requested", context, {
      sourceRunId: runId,
      targetRunId: result.run.id,
      reason: input.reason,
      options: {
        forceRerun: Boolean(input.forceRerun ?? true),
        useLatestPromptVersion: Boolean(input.useLatestPromptVersion),
        regenerateContext: Boolean(input.regenerateContext)
      }
    });

    return {
      retriedFromRunId: runId,
      run: result.run,
      artifact: result.artifact,
      reused: result.reused,
      mode: result.mode,
      factsHash: result.factsHash
    };
  }

  async overrideRun(
    runId: string,
    input: {
      reason: string;
      action: "accept_deterministic_fallback" | "approve_manual_edit" | "mark_approved";
      subjectRendered?: string;
      bodyRendered?: string;
    },
    context: TenantRequestContext
  ) {
    this.assertAdminWriteAccess(context);

    const run = await this.artifactService.getRun(runId);
    this.assertClientReadable(run.campaign.clientId, context);

    const updatedArtifact = await prisma.renderedOutboundArtifact.update({
      where: { sourceRunId: run.id },
      data: {
        ...(input.action === "approve_manual_edit" && input.subjectRendered
          ? { subjectRendered: input.subjectRendered }
          : {}),
        ...(input.action === "approve_manual_edit" && input.bodyRendered
          ? { bodyRendered: input.bodyRendered, plainTextRendered: input.bodyRendered }
          : {}),
        reviewRequired: false,
        compositionWarnings: {
          set: [
            ...(Array.isArray(run.renderedArtifact?.compositionWarnings)
              ? (run.renderedArtifact?.compositionWarnings as unknown[]).map((entry) => String(entry))
              : []),
            `override_action:${input.action}`
          ] as unknown as Prisma.InputJsonValue
        }
      }
    });

    const updatedRun = await prisma.outboundCompositionRun.update({
      where: { id: run.id },
      data: {
        status: "READY_TO_SEND",
        reviewReason: null,
        fallbackReason:
          input.action === "accept_deterministic_fallback"
            ? run.fallbackReason ?? "manual_override_accept_deterministic_fallback"
            : run.fallbackReason
      }
    });

    await this.writeWorkbenchEvent(run.sequenceEnrollmentId, "override_applied", context, {
      runId,
      action: input.action,
      reason: input.reason,
      updatedFields:
        input.action === "approve_manual_edit"
          ? {
              subjectEdited: Boolean(input.subjectRendered),
              bodyEdited: Boolean(input.bodyRendered)
            }
          : {}
    });

    return {
      run: updatedRun,
      artifact: updatedArtifact,
      overrideApplied: true
    };
  }

  private composeFromEnvelope(
    input: { sequenceEnrollmentId: string; stepNumber: number; forceRerun?: boolean },
    envelope: Awaited<ReturnType<CompositionContextResolverService["resolveEnrollmentStepContext"]>>
  ) {
    return this.candidateComposition.composeForEnrollmentStep({
      sequenceEnrollmentId: input.sequenceEnrollmentId,
      campaignId: envelope.campaignContext.campaignId,
      stepNumber: envelope.systemContext.stepNumber,
      envelope,
      forceRerun: input.forceRerun
    });
  }

  private async assertCampaignReadable(campaignId: string, context: TenantRequestContext) {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      select: { id: true, clientId: true }
    });

    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    this.assertClientReadable(campaign.clientId, context);
  }

  private assertClientReadable(clientId: string | null, context: TenantRequestContext) {
    if (context.principalType === "client") {
      const effectiveClientId = context.scopedClientId ?? context.clientId ?? context.tenantId;
      if (!effectiveClientId) {
        throw new ForbiddenException("Cross-tenant access is forbidden");
      }
      if (clientId && effectiveClientId !== clientId) {
        throw new ForbiddenException("Cross-tenant access is forbidden");
      }
    }
  }

  private assertAdminWriteAccess(context: TenantRequestContext) {
    if (context.principalType !== "operator" || context.role !== "ADMIN") {
      throw new ForbiddenException("admin_write_access_required");
    }
  }

  private async writeWorkbenchEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await prisma.eventLedgerEntry.create({
      data: {
        entityType: "outbound_composition",
        entityId,
        eventType: `outbound-composition.workbench.${action}`,
        eventSource: EventSource.OPERATOR_ACTION,
        normalizedPayload: ({
          context,
          payload
        } as unknown) as Prisma.InputJsonValue
      }
    });
  }

  private assertReason(value: string, code: string): string {
    const normalized = String(value ?? "").trim();
    if (!normalized) {
      throw new BadRequestException(code);
    }
    return normalized;
  }

  private resolveActor(context: TenantRequestContext): string {
    return String(context.principalEmail ?? context.principalId ?? context.operatorUserId ?? "unknown");
  }

  private async writePreExecutionEvent(input: {
    run: {
      id: string;
      campaignId: string;
      sequenceEnrollmentId: string;
      promptVersion: string | null;
      schemaVersion: string | null;
      promptSnapshotHash: string | null;
      riskTriggerFlags: unknown;
      approvalRequired: boolean;
      approvedBy: string | null;
      approvalReason: string | null;
    };
    eventType: string;
    context: TenantRequestContext;
    payload: Record<string, unknown>;
  }) {
    await prisma.eventLedgerEntry.create({
      data: {
        entityType: "outbound_composition",
        entityId: input.run.sequenceEnrollmentId,
        eventType: input.eventType,
        eventSource: EventSource.OPERATOR_ACTION,
        normalizedPayload: ({
          runId: input.run.id,
          campaignId: input.run.campaignId,
          approver: input.run.approvedBy,
          approvalReason: input.run.approvalReason,
          promptVersion: input.run.promptVersion,
          schemaVersion: input.run.schemaVersion,
          promptSnapshotHash: input.run.promptSnapshotHash,
          riskTriggerFlags: Array.isArray(input.run.riskTriggerFlags)
            ? input.run.riskTriggerFlags.map((entry) => String(entry))
            : [],
          approvalRequired: input.run.approvalRequired,
          actor: this.resolveActor(input.context),
          source: input.context.requestedFromSurface ?? "unknown",
          transition: input.payload
        } as unknown) as Prisma.InputJsonValue
      }
    });
  }

  private toPreExecutionError(error: unknown): Error {
    if (!(error instanceof Error)) {
      return new BadRequestException("pre_execution_transition_failed");
    }

    switch (error.message) {
      case "approval_reason_required":
      case "prompt_snapshot_hash_required":
      case "rejection_reason_required":
        return new BadRequestException(error.message);
      case "approval_invalidated_prompt_hash_changed":
      case "approval_required_before_execution":
      case "rejected_run_cannot_execute":
      case "rejected_run_cannot_be_approved_without_reset":
        return new ConflictException(error.message);
      default:
        return error;
    }
  }

}

