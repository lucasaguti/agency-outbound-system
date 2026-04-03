import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { prisma } from "@repo/db";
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
    input: { campaignId?: string; sequenceEnrollmentId?: string; limit?: number },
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

  private assertClientReadable(clientId: string, context: TenantRequestContext) {
    if (context.principalType === "client") {
      const effectiveClientId = context.clientId ?? context.tenantId;
      if (!effectiveClientId || effectiveClientId !== clientId) {
        throw new ForbiddenException("Cross-tenant access is forbidden");
      }
    }
  }

}

