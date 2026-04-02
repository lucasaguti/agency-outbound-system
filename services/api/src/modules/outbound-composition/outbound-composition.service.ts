import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CandidateCompositionService } from "./candidate-composition.service";
import { CompositionArtifactService } from "./composition-artifact.service";
import { CompositionContextResolverService } from "./composition-context-resolver.service";
import { CompositionSafeguardService } from "./composition-safeguard.service";

@Injectable()
export class OutboundCompositionService {
  constructor(
    private readonly contextResolver: CompositionContextResolverService,
    private readonly candidateComposition: CandidateCompositionService,
    private readonly safeguardService: CompositionSafeguardService,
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
    input: { sequenceEnrollmentId: string; stepNumber: number },
    context: TenantRequestContext
  ) {
    const envelope = await this.getContextEnvelope(input, context);

    const composed = this.candidateComposition.compose({
      firstName: this.readString(envelope.candidateContext.canonicalContact, "firstName", "there"),
      accountName: this.readString(envelope.candidateContext.canonicalAccount, "accountName", "your team"),
      stepNumber: envelope.systemContext.stepNumber,
      subjectFramework: envelope.stepContext.selectedTemplateFramework?.subjectFramework,
      bodyFramework: envelope.stepContext.selectedTemplateFramework?.bodyFramework
    });

    const safeguards = this.safeguardService.validate(composed);

    const saved = await this.artifactService.ensureArtifactForStep({
      campaignId: envelope.campaignContext.campaignId,
      sequenceEnrollmentId: input.sequenceEnrollmentId,
      contactId: envelope.candidateContext.contactId,
      accountId: envelope.candidateContext.accountId,
      stepNumber: envelope.systemContext.stepNumber,
      mode: envelope.systemContext.compositionMode,
      templateId: envelope.stepContext.selectedTemplateId,
      sequencePresetId: envelope.stepContext.sequencePresetId,
      offerProfileId: envelope.campaignContext.offerProfileId,
      clientProfileId: envelope.campaignContext.clientProfileId,
      fallbackReason:
        envelope.stepContext.resolutionSource === "unresolved"
          ? "template_resolution_unresolved"
          : envelope.stepContext.resolutionSource,
      subjectRendered: composed.subjectRendered,
      bodyRendered: composed.bodyRendered,
      plainTextRendered: composed.bodyRendered,
      personalizationRichness: envelope.candidateContext.personalizationRichness,
      guardrailOutcome: safeguards.guardrailOutcome,
      reviewRequired: safeguards.reviewRequired,
      compositionWarnings: safeguards.compositionWarnings,
      factUsageSummary: {
        verifiedFactCount: envelope.candidateContext.verifiedFacts.length,
        inferredFactCount: envelope.candidateContext.inferredFacts.length,
        missingFacts: envelope.candidateContext.missingFacts,
        evidenceRefsCount: envelope.candidateContext.evidenceRefs.length,
        templateResolutionSource: envelope.stepContext.resolutionSource
      }
    });

    return {
      ...saved,
      envelope
    };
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

  private readString(value: unknown, key: string, fallback: string): string {
    if (typeof value === "object" && value !== null) {
      const read = (value as Record<string, unknown>)[key];
      if (typeof read === "string" && read.trim().length > 0) {
        return read;
      }
    }
    return fallback;
  }
}

