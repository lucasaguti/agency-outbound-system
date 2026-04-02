import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CandidateCompositionService } from "./candidate-composition.service";
import { CompositionArtifactService } from "./composition-artifact.service";
import { CompositionContextResolverService } from "./composition-context-resolver.service";
import { CompositionPolicyService } from "./composition-policy.service";
import { CompositionSafeguardService } from "./composition-safeguard.service";
import { TemplateResolutionService } from "./template-resolution.service";

@Injectable()
export class OutboundCompositionService {
  constructor(
    private readonly contextResolver: CompositionContextResolverService,
    private readonly templateResolution: TemplateResolutionService,
    private readonly candidateComposition: CandidateCompositionService,
    private readonly safeguardService: CompositionSafeguardService,
    private readonly artifactService: CompositionArtifactService,
    private readonly policyService: CompositionPolicyService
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

  async ensureArtifactForEnrollmentStep(
    input: { sequenceEnrollmentId: string; stepNumber: number },
    context: TenantRequestContext
  ) {
    const resolved = await this.contextResolver.resolveEnrollmentStepContext(input.sequenceEnrollmentId, input.stepNumber);
    this.assertClientReadable(resolved.campaign.clientId, context);

    const template = await this.templateResolution.resolvePrimaryTemplate({
      templateSet: resolved.campaign.templateSet
    });

    const mode = this.policyService.selectMode({
      compositionPolicy: String((resolved.campaign as { compositionPolicy?: string }).compositionPolicy ?? "TEMPLATE_ONLY") as
        | "NONE"
        | "TEMPLATE_ONLY"
        | "LLM_BOUNDED"
        | "LLM_PREMIUM",
      personalizationMode: String(resolved.campaign.personalizationMode ?? "LIGHT") as "MINIMAL" | "LIGHT" | "DEEP"
    });

    const composed = this.candidateComposition.compose({
      firstName: resolved.contact.firstName,
      accountName: (resolved.contact as { accountName?: string }).accountName ?? null,
      stepNumber: resolved.stepNumber,
      subjectFramework: template?.subjectFramework,
      bodyFramework: template?.bodyFramework
    });

    const safeguards = this.safeguardService.validate(composed);
    const richness = this.policyService.computeRichness({
      firstName: resolved.contact.firstName,
      title: resolved.contact.title,
      personalizationNotes: resolved.contact.personalizationNotes
    });

    const saved = await this.artifactService.ensureArtifactForStep({
      campaignId: resolved.campaign.id,
      sequenceEnrollmentId: resolved.enrollment.id,
      contactId: resolved.contact.id,
      accountId: resolved.contact.accountId,
      stepNumber: resolved.stepNumber,
      mode,
      templateId: template?.id,
      sequencePresetId: resolved.campaign.sequencePresetId,
      offerProfileId: resolved.campaign.offerProfileId,
      clientProfileId: resolved.campaign.clientProfileId,
      fallbackReason: mode === "DETERMINISTIC_TEMPLATE" ? "policy_template_only" : null,
      subjectRendered: composed.subjectRendered,
      bodyRendered: composed.bodyRendered,
      plainTextRendered: composed.bodyRendered,
      personalizationRichness: richness,
      guardrailOutcome: safeguards.guardrailOutcome,
      reviewRequired: safeguards.reviewRequired,
      compositionWarnings: safeguards.compositionWarnings,
      factUsageSummary: {
        contactId: resolved.contact.id,
        usedTemplateId: template?.id ?? null,
        mode
      }
    });

    return saved;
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

