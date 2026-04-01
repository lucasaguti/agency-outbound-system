import { BadRequestException, Injectable } from "@nestjs/common";
import { prisma } from "@repo/db";
import type { ResearchRuntimeContract } from "./research-runtime-contracts";

@Injectable()
export class ResearchPromptContractBuilderService {
  private readonly defaults = {
    promptVersion: "v1",
    geoVerificationPromptVersion: "v1",
    outputSchemaVersion: "v1",
    confidenceSchemaVersion: "v1",
    toolPolicyVersion: "v1"
  };

  async build(runId: string): Promise<ResearchRuntimeContract> {
    const run = await prisma.researchRun.findUnique({
      where: { id: runId },
      include: { campaign: true, seedResearchProfile: true }
    });
    if (!run) {
      throw new BadRequestException("research_run_not_found_for_contract");
    }

    const campaign = run.campaign;
    const icpDefinition = this.asObject(campaign?.icpDefinition);
    const geographyScope = this.asObject(campaign?.geographyScope);

    if (!campaign || !icpDefinition || !geographyScope || !campaign.personalizationMode) {
      throw new BadRequestException("research_prompt_contract_missing_required_campaign_context");
    }

    const querySpec = this.asObject(run.querySpec) ?? {};
    const anchors = this.asObject(querySpec.anchors) ?? {};

    return {
      systemContext: {
        runId: run.id,
        campaignId: run.campaignId ?? undefined,
        researchMode: run.laneType,
        promptVersion: run.promptVersion ?? this.defaults.promptVersion,
        geoVerificationPromptVersion: (run as unknown as Record<string, unknown>).geoVerificationPromptVersion as string ?? this.defaults.geoVerificationPromptVersion,
        provider: run.provider ?? "openai",
        modelName: run.modelName ?? "mock-research-model",
        toolPolicyVersion: run.toolPolicyVersion ?? this.defaults.toolPolicyVersion,
        outputSchemaVersion: (run as unknown as Record<string, unknown>).outputSchemaVersion as string ?? this.defaults.outputSchemaVersion,
        confidenceSchemaVersion: (run as unknown as Record<string, unknown>).confidenceSchemaVersion as string ?? this.defaults.confidenceSchemaVersion,
        maxFetches: 8,
        maxSearchQueries: 10
      },
      campaignContext: {
        clientId: run.clientId,
        campaignId: run.campaignId ?? undefined,
        icpDefinition,
        geographyScope,
        offerSummary: this.readString(campaign.offerDefinitionSnapshot),
        targetRoles: this.readStringArray(icpDefinition["targetRoles"]),
        personalizationMode: campaign.personalizationMode,
        geographyStrictness: "HIGH"
      },
      laneContext:
        run.laneType === "DISCOVERY"
          ? {
              discoveryAnchorType: this.firstAnchorType(anchors),
              searchStartingTerms: this.readStringArray(querySpec.searchStartingTerms),
              minimumEvidenceCount: 2,
              namedPersonRequired: true
            }
          : {
              seedProfileId: run.seedResearchProfileId ?? undefined,
              seedSourceType: run.seedResearchProfile?.sourceType,
              seedBusinessName: run.seedResearchProfile?.sourceLabel ?? undefined,
              seedDomain: this.readString(run.seedResearchProfile?.normalizedSeed)
            },
      profileConstructionContext: {
        requiredAccountFields: ["canonicalName", "domain", "geography"],
        requiredContactFields: ["fullName", "title", "email"],
        requiredEvidenceMappings: ["account", "contact", "geography"],
        allowNamedPerson: true,
        allowGenericInboxFallback: true
      },
      safetyContext: {
        requiredSendCriticalFields: ["canonicalName", "fullName", "email", "geography"],
        provenanceRequired: true,
        suppressionCheckRequired: true,
        qualificationRequired: true,
        geographyScoreThreshold: 0.85,
        reviewRequiredIfGeoBelowThreshold: true,
        reviewRequiredIfConflictingEvidence: true,
        llmAssistOnly: true
      },
      historyContext: {
        canonicalAccountId: run.linkedCanonicalAccountId ?? undefined,
        canonicalContactIds: run.linkedCanonicalContactIds,
        priorRunIds: run.duplicateOfResearchRunId ? [run.duplicateOfResearchRunId] : []
      }
    };
  }

  private asObject(value: unknown) {
    if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
    return undefined;
  }

  private readString(value: unknown) {
    if (typeof value === "string") return value;
    return undefined;
  }

  private readStringArray(value: unknown) {
    return Array.isArray(value) ? value.map((item) => String(item)) : [];
  }

  private firstAnchorType(anchors: Record<string, unknown>) {
    if (typeof anchors.businessName === "string") return "BUSINESS_NAME";
    if (typeof anchors.websiteUrl === "string") return "WEBSITE";
    if (typeof anchors.domain === "string") return "DOMAIN";
    if (typeof anchors.personName === "string") return "PERSON_NAME";
    return "INDUSTRY_GEO";
  }
}

