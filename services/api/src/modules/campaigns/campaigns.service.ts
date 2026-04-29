import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import {
  CampaignCompositionPolicy,
  CampaignStatus,
  CampaignType,
  ContactSendableStatus,
  ClientStatus,
  CopyReviewStatus,
  EvaluationWindowStatus,
  OfferReadinessStatus,
  OfferStatus,
  PlaybookStatus,
  Prisma,
  QualificationResult,
  ReputationStatus,
  SendingIdentityStatus,
  SuppressionScope,
  SequencePresetStatus,
  TenantAccountType,
  TemplateStatus,
  TemplateType,
  WarmupState,
  prisma
} from "@repo/db";
import { loadAppEnv } from "@repo/config";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { LeadMaterializationService } from "../lead-materialization/lead-materialization.service";
import { evaluateLlmModePolicy } from "../llm-governance/llm-mode-policy";
import {
  assertAllowedCampaignOwnership,
  assertCampaignClientBindingRules,
  resolveCampaignTypeForPolicy
} from "./campaign-tenancy-policy";
import {
  applyCampaignLaunchPolicyToChecks,
  type CanonicalCheckTreatmentWhenCandidateSelected,
  type LeadReadinessPriority,
  resolveCampaignLaunchPolicyContract
} from "./campaign-launch-policy";
import { resolveCampaignAssembly } from "./campaign-assembly-resolver";
import {
  LAUNCH_CHECK_DUAL_OUTPUT_BRIDGE_CONTRACT,
  type LaunchCheckEvaluation,
  buildLaunchCheckTaxonomyEnvelope,
  resolveLaunchCheckDefinition,
  toLaunchCheckEvaluation
} from "./launch-check-taxonomy";
import { CreateCampaignDto } from "./dto/create-campaign.dto";
import { OverrideCampaignProtectedFieldsDto } from "./dto/override-campaign-protected-fields.dto";
import { UpdateCampaignDto } from "./dto/update-campaign.dto";

type CandidateFirstPhase1EnvShape = ReturnType<typeof loadAppEnv> & {
  CANDIDATE_FIRST_BUSINESS_LAUNCH_ENABLED: boolean;
  CANDIDATE_FIRST_BUSINESS_LAUNCH_TENANT_ALLOWLIST: string;
  CANDIDATE_FIRST_BUSINESS_LAUNCH_CLIENT_ALLOWLIST: string;
  CANDIDATE_FIRST_AGENCY_LAUNCH_ENABLED: boolean;
  CANDIDATE_FIRST_AGENCY_LAUNCH_TENANT_ALLOWLIST: string;
  CANDIDATE_FIRST_AGENCY_LAUNCH_CLIENT_ALLOWLIST: string;
};

type LeadReadinessLaneMode = "CANONICAL_ONLY" | "CANDIDATE_ONLY" | "CANONICAL_OR_CANDIDATE";

type DraftLaunchCheck = {
  key: string;
  passed: boolean;
  details: string;
  reasonCodes?: string[];
  lane?: "canonical" | "candidate";
  laneMode?: LeadReadinessLaneMode;
  laneSource?: string;
};

type LeadReadinessAggregationResult = {
  checks: DraftLaunchCheck[];
  selectedLane: "canonical" | "candidate" | "none";
  canonicalLanePassed: boolean;
  candidateLanePassed: boolean;
  aggregationMode: LeadReadinessLaneMode;
};

@Injectable()
export class CampaignsService {
  private readonly env = loadAppEnv() as CandidateFirstPhase1EnvShape;
  private readonly logger = new Logger(CampaignsService.name);

  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly leadMaterializationService: LeadMaterializationService
  ) {}

  async listCampaigns() {
    try {
      return await prisma.campaign.findMany({
        orderBy: [{ createdAt: "desc" }],
        include: {
          evaluationWindow: true,
          copyReviews: {
            orderBy: [{ createdAt: "desc" }],
            take: 5
          }
        }
      });
    } catch (error) {
      this.logger.error(
        JSON.stringify({
          message: "campaigns_list_query_failed",
          stage: "with_relations",
          error: error instanceof Error ? error.message : String(error)
        })
      );

      try {
        return await prisma.campaign.findMany({
          orderBy: [{ createdAt: "desc" }]
        });
      } catch (fallbackError) {
        this.logger.error(
          JSON.stringify({
            message: "campaigns_list_query_failed",
            stage: "fallback_base_query",
            error: fallbackError instanceof Error ? fallbackError.message : String(fallbackError)
          })
        );
        return [];
      }
    }
  }

  async getCampaign(campaignId: string) {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: {
        evaluationWindow: true,
        copyReviews: {
          orderBy: [{ createdAt: "desc" }]
        },
        outboundCompositionRuns: {
          orderBy: [{ createdAt: "desc" }],
          take: 10,
          include: {
            renderedArtifact: true,
            template: true
          }
        }
      }
    });

    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    return campaign;
  }

  async createCampaign(dto: CreateCampaignDto, context: TenantRequestContext) {
    const advancedOverrides = dto.advancedOverrides ?? {};
    const requestedClientProfileId = advancedOverrides.clientProfileId ?? dto.clientProfileId;
    const requestedPlaybookId = advancedOverrides.playbookId ?? dto.playbookId;
    const requestedOfferProfileId = advancedOverrides.offerProfileId ?? dto.offerProfileId;
    const requestedSequencePresetId = advancedOverrides.sequencePresetId ?? dto.sequencePresetId;
    const requestedTemplateSet =
      advancedOverrides.templateSet !== undefined ? advancedOverrides.templateSet : dto.templateSet;
    const requestedPrimaryTemplateIds =
      advancedOverrides.primaryTemplateIds !== undefined ? advancedOverrides.primaryTemplateIds : dto.primaryTemplateIds;

    const campaignType = resolveCampaignTypeForPolicy({
      campaignType: dto.campaignType,
      clientId: dto.clientId
    });

    const policyResolution = resolveCampaignLaunchPolicyContract({
      accountType: context.ownershipAccountType,
      campaignType,
      clientId: dto.clientId,
      tenantId: context.tenantId,
      compositionPolicy: null,
      candidateFirstBusinessLaunchEnabled: this.env.CANDIDATE_FIRST_BUSINESS_LAUNCH_ENABLED,
      candidateFirstBusinessTenantAllowlist: this.readCsv(this.env.CANDIDATE_FIRST_BUSINESS_LAUNCH_TENANT_ALLOWLIST),
      candidateFirstBusinessClientAllowlist: this.readCsv(this.env.CANDIDATE_FIRST_BUSINESS_LAUNCH_CLIENT_ALLOWLIST),
      candidateFirstAgencyLaunchEnabled: this.env.CANDIDATE_FIRST_AGENCY_LAUNCH_ENABLED,
      candidateFirstAgencyTenantAllowlist: this.readCsv(this.env.CANDIDATE_FIRST_AGENCY_LAUNCH_TENANT_ALLOWLIST),
      candidateFirstAgencyClientAllowlist: this.readCsv(this.env.CANDIDATE_FIRST_AGENCY_LAUNCH_CLIENT_ALLOWLIST)
    });

    const resolvedAssembly = await resolveCampaignAssembly({
      campaignType,
      campaignClientId: dto.clientId,
      context,
      resolvedByPolicyContract: policyResolution.contract.id,
      explicit: {
        clientProfileId: requestedClientProfileId,
        playbookId: requestedPlaybookId,
        offerProfileId: requestedOfferProfileId,
        sequencePresetId: requestedSequencePresetId,
        templateSet: requestedTemplateSet,
        primaryTemplateIds: requestedPrimaryTemplateIds
      }
    });

    assertCampaignClientBindingRules({
      campaignType,
      clientId: dto.clientId
    });

    const dependency = await this.assertDependencyGraph({
      campaignType,
      clientId: dto.clientId,
      clientProfileId: resolvedAssembly.clientProfileId,
      playbookId: resolvedAssembly.playbookId,
      offerProfileId: resolvedAssembly.offerProfileId,
      sequencePresetId: resolvedAssembly.sequencePresetId
    });

    assertAllowedCampaignOwnership({
      ownerAccountType: dependency.ownerAccountType,
      campaignType
    });
    this.assertCampaignClientScopeRules({
      campaignType,
      clientId: dto.clientId,
      context
    });

    if (!dto.sendingIdentityId) {
      throw new BadRequestException("A DNS-ready sending identity must be selected");
    }

    const selectedSendingIdentity = await this.resolveSendingIdentityForMutation({
      sendingIdentityId: dto.sendingIdentityId,
      campaignType,
      campaignClientId: dto.clientId,
      context
    });

    const created = await prisma.campaign.create({
      data: {
        clientId: dto.clientId,
        campaignType,
        clientProfileId: resolvedAssembly.clientProfileId,
        playbookId: resolvedAssembly.playbookId,
        offerProfileId: resolvedAssembly.offerProfileId,
        sequencePresetId: resolvedAssembly.sequencePresetId,
        campaignName: dto.campaignName,
        status: dto.status ?? CampaignStatus.DRAFT,
        icpDefinition: this.toJsonInput(dto.icpDefinition),
        icpSummary: dto.icpSummary,
        offerDefinitionSnapshot: this.toJsonInput(dto.offerDefinitionSnapshot),
        geographyScope: this.toJsonInput(dto.geographyScope),
        handoffType: "EMAIL",
        sendingIdentityId: selectedSendingIdentity.id,
        personalizationMode: dto.personalizationMode,
        templateSet: this.toJsonInput(resolvedAssembly.templateSet),
        dailySendCap: dto.dailySendCap,
        minimumEvaluationDays: dto.minimumEvaluationDays,
        minimumEvaluationSentCount: dto.minimumEvaluationSentCount,
        launchHypothesis: dto.launchHypothesis,
        successMetricDefinition: dto.successMetricDefinition
      } as any,
      include: {
        evaluationWindow: true
      }
    });

    await this.writeCampaignEvent(created.id, "campaign_created", context, {
      status: created.status,
      campaignName: created.campaignName
    });

    return created;
  }

  async updateCampaign(campaignId: string, dto: UpdateCampaignDto, context: TenantRequestContext) {
    const existing = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: {
        evaluationWindow: true,
        client: {
          select: {
            tenantAccountType: true
          }
        }
      }
    });
    if (!existing) {
      throw new NotFoundException("Campaign not found");
    }

    const nextClientId = dto.clientId !== undefined ? dto.clientId : existing.clientId;
    const advancedOverrides = dto.advancedOverrides ?? {};
    const requestedClientProfileId = advancedOverrides.clientProfileId;
    const requestedPlaybookId = advancedOverrides.playbookId;
    const requestedOfferProfileId = advancedOverrides.offerProfileId ?? dto.offerProfileId;
    const requestedSequencePresetId = advancedOverrides.sequencePresetId ?? dto.sequencePresetId;
    const requestedTemplateSet =
      advancedOverrides.templateSet !== undefined ? advancedOverrides.templateSet : dto.templateSet;
    const requestedPrimaryTemplateIds =
      advancedOverrides.primaryTemplateIds !== undefined ? advancedOverrides.primaryTemplateIds : dto.primaryTemplateIds;

    const campaignType = resolveCampaignTypeForPolicy({
      campaignType: dto.campaignType ?? existing.campaignType,
      clientId: nextClientId
    });

    const policyResolution = resolveCampaignLaunchPolicyContract({
      accountType: existing.client?.tenantAccountType ?? context.ownershipAccountType,
      campaignType,
      clientId: nextClientId,
      tenantId: context.tenantId,
      compositionPolicy: existing.compositionPolicy,
      candidateFirstBusinessLaunchEnabled: this.env.CANDIDATE_FIRST_BUSINESS_LAUNCH_ENABLED,
      candidateFirstBusinessTenantAllowlist: this.readCsv(this.env.CANDIDATE_FIRST_BUSINESS_LAUNCH_TENANT_ALLOWLIST),
      candidateFirstBusinessClientAllowlist: this.readCsv(this.env.CANDIDATE_FIRST_BUSINESS_LAUNCH_CLIENT_ALLOWLIST),
      candidateFirstAgencyLaunchEnabled: this.env.CANDIDATE_FIRST_AGENCY_LAUNCH_ENABLED,
      candidateFirstAgencyTenantAllowlist: this.readCsv(this.env.CANDIDATE_FIRST_AGENCY_LAUNCH_TENANT_ALLOWLIST),
      candidateFirstAgencyClientAllowlist: this.readCsv(this.env.CANDIDATE_FIRST_AGENCY_LAUNCH_CLIENT_ALLOWLIST)
    });

    const resolvedAssembly = await resolveCampaignAssembly({
      campaignType,
      campaignClientId: nextClientId,
      context,
      resolvedByPolicyContract: policyResolution.contract.id,
      explicit: {
        clientProfileId: requestedClientProfileId,
        playbookId: requestedPlaybookId,
        offerProfileId: requestedOfferProfileId,
        sequencePresetId: requestedSequencePresetId,
        templateSet: requestedTemplateSet,
        primaryTemplateIds: requestedPrimaryTemplateIds
      },
      current: {
        clientProfileId: existing.clientProfileId,
        playbookId: existing.playbookId,
        offerProfileId: existing.offerProfileId,
        sequencePresetId: existing.sequencePresetId,
        templateSet: existing.templateSet
      }
    });

    const dependency = await this.assertDependencyGraph({
      campaignType,
      clientId: nextClientId ?? undefined,
      clientProfileId: resolvedAssembly.clientProfileId,
      playbookId: resolvedAssembly.playbookId,
      offerProfileId: resolvedAssembly.offerProfileId,
      sequencePresetId: resolvedAssembly.sequencePresetId
    });

    assertAllowedCampaignOwnership({
      ownerAccountType: dependency.ownerAccountType,
      campaignType
    });
    assertCampaignClientBindingRules({
      campaignType,
      clientId: nextClientId
    });
    this.assertCampaignClientScopeRules({
      campaignType,
      clientId: nextClientId,
      context
    });

    const nextSendingIdentity =
      dto.sendingIdentityId !== undefined
        ? await this.resolveSendingIdentityForMutation({
            sendingIdentityId: dto.sendingIdentityId,
            campaignType,
            campaignClientId: nextClientId ?? undefined,
            context
          })
        : null;

    const hasProtectedFieldMutations =
      dto.icpDefinition !== undefined ||
      dto.offerProfileId !== undefined ||
      advancedOverrides.offerProfileId !== undefined ||
      dto.sequencePresetId !== undefined ||
      advancedOverrides.sequencePresetId !== undefined ||
      dto.primaryTemplateIds !== undefined ||
      advancedOverrides.primaryTemplateIds !== undefined ||
      dto.templateSet !== undefined ||
      advancedOverrides.templateSet !== undefined ||
      advancedOverrides.clientProfileId !== undefined ||
      advancedOverrides.playbookId !== undefined;

    if (existing.evaluationWindow?.status === EvaluationWindowStatus.ACTIVE && hasProtectedFieldMutations) {
      throw new BadRequestException(
        "Protected campaign fields cannot be changed during an active evaluation window without override"
      );
    }

    if (
      dto.status === CampaignStatus.APPROVED ||
      dto.status === CampaignStatus.ACTIVE ||
      dto.status === CampaignStatus.PAUSED ||
      dto.status === CampaignStatus.COMPLETED
    ) {
      throw new BadRequestException("Use lifecycle endpoints for status transitions");
    }

    if (requestedOfferProfileId || requestedSequencePresetId) {
      await this.assertApprovedReferences({
        offerProfileId: resolvedAssembly.offerProfileId,
        sequencePresetId: resolvedAssembly.sequencePresetId
      });
    }

    const updated = await prisma.campaign.update({
      where: { id: campaignId },
      data: {
        campaignName: dto.campaignName,
        clientId: dto.clientId,
        campaignType,
        status: dto.status,
        icpDefinition: this.toJsonInput(dto.icpDefinition),
        icpSummary: dto.icpSummary,
        offerDefinitionSnapshot: this.toJsonInput(dto.offerDefinitionSnapshot),
        geographyScope: this.toJsonInput(dto.geographyScope),
        handoffType: "EMAIL",
        sendingIdentityId: nextSendingIdentity ? nextSendingIdentity.id : undefined,
        personalizationMode: dto.personalizationMode,
        clientProfileId: requestedClientProfileId !== undefined ? resolvedAssembly.clientProfileId : undefined,
        playbookId: requestedPlaybookId !== undefined ? resolvedAssembly.playbookId : undefined,
        templateSet:
          requestedTemplateSet !== undefined || requestedPrimaryTemplateIds !== undefined
            ? this.toJsonInput(resolvedAssembly.templateSet)
            : undefined,
        dailySendCap: dto.dailySendCap,
        minimumEvaluationDays: dto.minimumEvaluationDays,
        minimumEvaluationSentCount: dto.minimumEvaluationSentCount,
        launchHypothesis: dto.launchHypothesis,
        successMetricDefinition: dto.successMetricDefinition,
        offerProfileId: requestedOfferProfileId !== undefined ? resolvedAssembly.offerProfileId : undefined,
        sequencePresetId: requestedSequencePresetId !== undefined ? resolvedAssembly.sequencePresetId : undefined
      } as any,
      include: {
        evaluationWindow: true
      }
    });

    await this.writeCampaignEvent(updated.id, "campaign_updated", context, {
      status: updated.status
    });

    return updated;
  }

  async moveToAwaitingLaunchChecks(campaignId: string, context: TenantRequestContext) {
    const existing = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!existing) {
      throw new NotFoundException("Campaign not found");
    }
    if (existing.status !== CampaignStatus.DRAFT) {
      throw new BadRequestException("Campaign must be DRAFT before requesting launch checks");
    }

    const updated = await prisma.campaign.update({
      where: { id: campaignId },
      data: { status: CampaignStatus.AWAITING_LAUNCH_CHECKS }
    });

    await this.writeCampaignEvent(updated.id, "awaiting_launch_checks", context, {
      status: updated.status
    });

    return updated;
  }

  async runLaunchChecks(campaignId: string) {
    // v1.5 authority boundary:
    // `runLaunchChecks` is the live lifecycle gate evaluator used by approve/activate paths.
    // Sandbox can execute rehearsal checks but does not replace this live authority path.
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: {
        client: {
          select: {
            tenantAccountType: true
          }
        },
        clientProfile: true,
        copyReviews: {
          orderBy: [{ createdAt: "desc" }],
          take: 1
        }
      }
    });
    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    const [offer, approvedReadiness, playbook, sequencePreset, readySendingIdentity, canonicalContacts, latestCandidateRun] = await Promise.all([
      prisma.offerProfile.findUnique({ where: { id: campaign.offerProfileId } }),
      prisma.offerReadinessReview.findFirst({
        where: {
          offerProfileId: campaign.offerProfileId,
          reviewStatus: OfferReadinessStatus.APPROVED
        }
      }),
      prisma.industryPlaybook.findUnique({ where: { id: (campaign as any).playbookId } }),
      prisma.sequencePreset.findUnique({ where: { id: campaign.sequencePresetId } }),
      this.resolveReadySendingIdentityForLaunch(campaign as any),
      campaign.clientId
        ? prisma.contact.findMany({
            where: {
              clientId: campaign.clientId
            },
            select: {
              id: true,
              email: true,
              sendableStatus: true,
              confidenceScore: true,
              sourceProvenance: true
            },
            orderBy: [{ updatedAt: "desc" }]
          })
        : Promise.resolve([]),
      (prisma as any).campaignCandidateIdentificationRun.findFirst({
        where: {
          campaignId,
          status: "COMPLETED"
        },
        orderBy: [{ createdAt: "desc" }]
      })
    ]);

    const latestCopyReview = campaign.copyReviews[0];
    const selectedCompositionMode = this.resolveCompositionMode({
      compositionPolicy: campaign.compositionPolicy,
      personalizationMode: campaign.personalizationMode
    });

    const templateResolution =
      playbook && sequencePreset
        ? await this.evaluateTemplateResolutionReadiness({
            playbookId: playbook.id,
            templateSet: campaign.templateSet,
            stepDefinitions: sequencePreset.stepDefinitions
          })
        : {
            passed: false,
            details: "Template resolution cannot run without playbook and sequence preset"
          };

    const providerReadiness = this.evaluateProviderReadiness(selectedCompositionMode);
    const fallbackReadiness =
      playbook && campaign.allowDeterministicFallback
        ? await this.evaluateFallbackTemplateReadiness(playbook.id)
        : {
            passed: !campaign.allowDeterministicFallback,
            details: campaign.allowDeterministicFallback
              ? "Deterministic fallback enabled but playbook is unavailable"
              : "Deterministic fallback disabled by campaign policy"
          };

    const policyConfigured = this.evaluateComposerPolicyConfigured(campaign);

    const materializationPolicySnapshot = {
      maxMaterializedLeadsPerRun: Number((this.env as Record<string, unknown>).MAX_MATERIALIZED_LEADS_PER_RUN ?? 150),
      minSendabilityScore: Number((this.env as Record<string, unknown>).MIN_SENDABILITY_SCORE ?? 0.7),
      minConfidenceScore: Number((this.env as Record<string, unknown>).MIN_CONFIDENCE_SCORE ?? 0.65)
    };

    const cappedContacts = canonicalContacts.slice(0, Math.max(1, materializationPolicySnapshot.maxMaterializedLeadsPerRun));
    const hadCanonicalContacts = cappedContacts.length > 0;

    let latestLiveMaterializationRun = await (prisma as any).leadMaterializationRun.findFirst({
      where: {
        campaignId,
        surface: "LIVE_LAUNCH"
      },
      include: {
        items: {
          select: {
            contactId: true,
            sourcePath: true,
            confidence: true,
            sendabilityStatus: true,
            provenanceJson: true
          }
        }
      },
      orderBy: [{ createdAt: "desc" }]
    });

    const shouldAttemptLiveMaterialization = !hadCanonicalContacts && campaign.status === CampaignStatus.AWAITING_LAUNCH_CHECKS;
    if (shouldAttemptLiveMaterialization) {
      await this.leadMaterializationService.materializeForExecution({
        campaignId,
        surface: "LIVE_LAUNCH",
        requestedBy: "campaigns.runLaunchChecks"
      });

      latestLiveMaterializationRun = await (prisma as any).leadMaterializationRun.findFirst({
        where: {
          campaignId,
          surface: "LIVE_LAUNCH"
        },
        include: {
          items: {
            select: {
              contactId: true,
              sourcePath: true,
              confidence: true,
              sendabilityStatus: true,
              provenanceJson: true
            }
          }
        },
        orderBy: [{ createdAt: "desc" }]
      });
    }

    const materializedContactIds: string[] = Array.isArray(latestLiveMaterializationRun?.items)
      ? latestLiveMaterializationRun.items
          .map((item: { contactId?: string | null }) => (typeof item.contactId === "string" ? item.contactId : ""))
          .filter(Boolean)
      : [];

    const selectedContacts = materializedContactIds.length > 0
      ? cappedContacts.filter((contact) => materializedContactIds.includes(String(contact.id)))
      : cappedContacts;

    const selectedEmails = selectedContacts
      .map((contact) => String(contact.email ?? "").trim().toLowerCase())
      .filter(Boolean);
    const duplicateEmailCount = selectedEmails.length - new Set(selectedEmails).size;

    const suppressionMatches = selectedContacts.length > 0
      ? await prisma.suppressionRecord.findMany({
          where: {
            activeFlag: true,
            OR: [
              { contactId: { in: selectedContacts.map((row) => row.id) } },
              { email: { in: selectedEmails } }
            ],
            AND: [
              {
                OR: [
                  { scope: SuppressionScope.GLOBAL },
                  { scope: SuppressionScope.CLIENT, clientId: campaign.clientId },
                  { scope: SuppressionScope.CAMPAIGN, campaignId }
                ]
              }
            ]
          },
          select: {
            id: true
          }
        })
      : [];

    const sendableCount = selectedContacts.filter(
      (contact) => contact.sendableStatus === ContactSendableStatus.SENDABLE
    ).length;
    const sendabilityRatio = selectedContacts.length > 0 ? sendableCount / selectedContacts.length : 0;

    const confidenceValues = selectedContacts
      .map((contact) => (typeof contact.confidenceScore === "number" ? contact.confidenceScore : null))
      .filter((value): value is number => typeof value === "number");
    const confidenceAverage =
      confidenceValues.length > 0
        ? confidenceValues.reduce((acc, value) => acc + value, 0) / confidenceValues.length
        : 0;
    const confidenceThresholdMissCount = selectedContacts.filter(
      (contact) => (typeof contact.confidenceScore === "number" ? contact.confidenceScore : 0) < materializationPolicySnapshot.minConfidenceScore
    ).length;

    const provenanceMissingCount = selectedContacts.filter(
      (contact) => typeof contact.sourceProvenance !== "object" || contact.sourceProvenance === null
    ).length;

    const materializationReasonCodes = this.normalizeReasonCodes(
      Array.isArray(latestLiveMaterializationRun?.reasonCodes)
        ? latestLiveMaterializationRun.reasonCodes.map((code: unknown) => String(code))
        : []
    );
    const materializationNeeded = !hadCanonicalContacts;
    const materializationComplete =
      !materializationNeeded || latestLiveMaterializationRun?.status === "COMPLETED_CANONICAL";

    const policyResolution = resolveCampaignLaunchPolicyContract({
      accountType: campaign.client?.tenantAccountType ?? null,
      campaignType: campaign.campaignType,
      clientId: campaign.clientId,
      tenantId: null,
      compositionPolicy: campaign.compositionPolicy,
      candidateFirstBusinessLaunchEnabled: this.env.CANDIDATE_FIRST_BUSINESS_LAUNCH_ENABLED,
      candidateFirstBusinessTenantAllowlist: this.readCsv(this.env.CANDIDATE_FIRST_BUSINESS_LAUNCH_TENANT_ALLOWLIST),
      candidateFirstBusinessClientAllowlist: this.readCsv(this.env.CANDIDATE_FIRST_BUSINESS_LAUNCH_CLIENT_ALLOWLIST),
      candidateFirstAgencyLaunchEnabled: this.env.CANDIDATE_FIRST_AGENCY_LAUNCH_ENABLED,
      candidateFirstAgencyTenantAllowlist: this.readCsv(this.env.CANDIDATE_FIRST_AGENCY_LAUNCH_TENANT_ALLOWLIST),
      candidateFirstAgencyClientAllowlist: this.readCsv(this.env.CANDIDATE_FIRST_AGENCY_LAUNCH_CLIENT_ALLOWLIST)
    });

    const rawMaterializationItems: Array<{
      contactId?: string | null;
      sourcePath?: string | null;
      confidence?: number | null;
      sendabilityStatus?: ContactSendableStatus | null;
      provenanceJson?: unknown;
    }> = Array.isArray(latestLiveMaterializationRun?.items) ? latestLiveMaterializationRun.items : [];

    const candidateLaneItems = rawMaterializationItems.filter((item) =>
      String(item.sourcePath ?? "").toLowerCase().includes("candidate")
    );
    const candidateContactIdsRaw = candidateLaneItems
      .map((item) => (typeof item.contactId === "string" ? item.contactId : ""))
      .filter(Boolean);
    const candidateContactIds = Array.from(new Set(candidateContactIdsRaw));
    const candidateDuplicateContactCount = candidateContactIdsRaw.length - candidateContactIds.length;

    const candidateSuppressionMatches = candidateContactIds.length > 0
      ? await prisma.suppressionRecord.findMany({
          where: {
            activeFlag: true,
            contactId: { in: candidateContactIds },
            AND: [
              {
                OR: [
                  { scope: SuppressionScope.GLOBAL },
                  { scope: SuppressionScope.CLIENT, clientId: campaign.clientId },
                  { scope: SuppressionScope.CAMPAIGN, campaignId }
                ]
              }
            ]
          },
          select: {
            id: true
          }
        })
      : [];

    const candidateSendableCount = candidateLaneItems.filter(
      (item) => item.sendabilityStatus === ContactSendableStatus.SENDABLE
    ).length;
    const candidateSendabilityRatio = candidateLaneItems.length > 0 ? candidateSendableCount / candidateLaneItems.length : 0;
    const candidateConfidenceValues = candidateLaneItems
      .map((item) => (typeof item.confidence === "number" ? item.confidence : null))
      .filter((value): value is number => typeof value === "number");
    const candidateConfidenceAverage =
      candidateConfidenceValues.length > 0
        ? candidateConfidenceValues.reduce((acc, value) => acc + value, 0) / candidateConfidenceValues.length
        : 0;
    const candidateConfidenceThresholdMissCount = candidateLaneItems.filter(
      (item) => (typeof item.confidence === "number" ? item.confidence : 0) < materializationPolicySnapshot.minConfidenceScore
    ).length;
    const candidateProvenanceMissingCount = candidateLaneItems.filter(
      (item) => typeof item.provenanceJson !== "object" || item.provenanceJson === null
    ).length;

    const canonicalLeadChecks = this.evaluateCanonicalLeadReadinessChecks({
      selectedContactsCount: selectedContacts.length,
      materializedContactIdsCount: materializedContactIds.length,
      materializationReasonCodes,
      materializationNeeded,
      campaignStatus: campaign.status,
      provenanceMissingCount,
      sendabilityRatio,
      minSendabilityScore: materializationPolicySnapshot.minSendabilityScore,
      confidenceThresholdMissCount,
      confidenceAverage,
      minConfidenceScore: materializationPolicySnapshot.minConfidenceScore,
      suppressionMatchesCount: suppressionMatches.length,
      duplicateEmailCount,
      materializationComplete,
      materializationStatus: String(latestLiveMaterializationRun?.status ?? "unknown"),
      laneMode: policyResolution.leadReadinessMode
    });

    const candidateLeadChecks = this.evaluateCandidateLeadReadinessChecks({
      candidateItemsCount: candidateLaneItems.length,
      candidateProvenanceMissingCount,
      candidateSendabilityRatio,
      minSendabilityScore: materializationPolicySnapshot.minSendabilityScore,
      candidateConfidenceThresholdMissCount,
      candidateConfidenceAverage,
      minConfidenceScore: materializationPolicySnapshot.minConfidenceScore,
      candidateSuppressionMatchesCount: candidateSuppressionMatches.length,
      candidateDuplicateContactCount,
      materializationComplete,
      materializationStatus: String(latestLiveMaterializationRun?.status ?? "unknown"),
      materializationReasonCodes,
      laneMode: policyResolution.leadReadinessMode
    });

    const leadReadinessAggregation = this.aggregateLeadReadinessChecksForLaneMode({
      laneMode: policyResolution.leadReadinessMode,
      canonicalChecks: canonicalLeadChecks,
      candidateChecks: candidateLeadChecks
    });

    const leadReadinessPriority: LeadReadinessPriority = policyResolution.leadReadinessPriority;

    const canonicalCheckTreatmentWhenCandidateSelected: CanonicalCheckTreatmentWhenCandidateSelected =
      policyResolution.canonicalCheckTreatmentWhenCandidateSelected;

    const canonicalFailuresWhenCandidateSelected =
      canonicalCheckTreatmentWhenCandidateSelected === "hide_from_required"
        ? canonicalLeadChecks
            .filter((check) => !check.passed)
            .map((check) => ({
              key: check.key,
              details: check.details,
              reasonCodes: check.reasonCodes ?? []
            }))
        : [];

    const downstreamExecutionContinuityReady =
      leadReadinessAggregation.selectedLane === "canonical"
        ? selectedContacts.length > 0
        : leadReadinessAggregation.selectedLane === "candidate"
          ? selectedContacts.length > 0
          : false;

    const downstreamExecutionContinuityReasonCodes = downstreamExecutionContinuityReady
      ? []
      : this.normalizeReasonCodes([
          leadReadinessAggregation.selectedLane === "candidate"
            ? "candidate_lane_ready_but_canonical_dispatch_substrate_unavailable"
            : "lead_readiness_lane_not_satisfied"
        ]);

    const checks: DraftLaunchCheck[] = [
      ...leadReadinessAggregation.checks,
      {
        key: "approved_offer_readiness",
        passed: offer?.status === OfferStatus.APPROVED && !!approvedReadiness,
        details:
          offer?.status === OfferStatus.APPROVED && approvedReadiness
            ? "Offer has approved profile and readiness review"
            : "Offer must be APPROVED and have an APPROVED readiness review"
      },
      {
        key: "playbook_present",
        passed: Boolean(playbook) && playbook?.status !== PlaybookStatus.ARCHIVED,
        details:
          playbook && playbook.status !== PlaybookStatus.ARCHIVED
            ? "Campaign references an active playbook"
            : "Campaign must reference a non-archived playbook"
      },
      {
        key: "approved_sequence_preset",
        passed: sequencePreset?.status === SequencePresetStatus.APPROVED,
        details:
          sequencePreset?.status === SequencePresetStatus.APPROVED
            ? "Sequence preset is approved"
            : "Campaign must reference an APPROVED sequence preset"
      },
      {
        key: "sending_identity_ready",
        passed: !!readySendingIdentity,
        details: readySendingIdentity
          ? `Selected sending identity is launch-ready (${readySendingIdentity.domainName})`
          : "Selected sending identity is missing or not launch-ready"
      },
      {
        key: "copy_review_status",
        passed: this.isCopyReviewValidForMode(latestCopyReview?.reviewStatus, selectedCompositionMode),
        details:
          this.isCopyReviewValidForMode(latestCopyReview?.reviewStatus, selectedCompositionMode)
            ? `Latest copy review is ${latestCopyReview?.reviewStatus ?? "unknown"} for ${selectedCompositionMode}`
            : `Latest copy review must be PASS or WARNING for ${selectedCompositionMode}`
      },
      {
        key: "client_profile_send_controls",
        passed:
          campaign.clientProfile.allowedSendDays.length > 0 &&
          !!campaign.clientProfile.allowedSendWindowStartLocal &&
          !!campaign.clientProfile.allowedSendWindowEndLocal,
        details:
          campaign.clientProfile.allowedSendDays.length > 0 &&
          !!campaign.clientProfile.allowedSendWindowStartLocal &&
          !!campaign.clientProfile.allowedSendWindowEndLocal
            ? "Client profile send controls are configured"
            : "Client profile allowed send days and time window are required"
      },
      {
        key: "downstream_execution_continuity_ready",
        passed: downstreamExecutionContinuityReady,
        details: downstreamExecutionContinuityReady
          ? "Downstream execution continuity ready for selected lead-readiness lane"
          : leadReadinessAggregation.selectedLane === "candidate"
            ? "Candidate lane passed readiness, but enrollment/send path still requires canonical contact substrate; launch remains blocked"
            : "Downstream continuity cannot be verified because no lead-readiness lane satisfied required checks",
        reasonCodes: downstreamExecutionContinuityReasonCodes
      },
      {
        key: "composer_policy_configured",
        passed: policyConfigured.passed,
        details: policyConfigured.details
      },
      {
        key: "composer_template_resolution",
        passed: templateResolution.passed,
        details: templateResolution.details
      },
      {
        key: "composer_provider_ready",
        passed: providerReadiness.passed,
        details: providerReadiness.details
      },
      {
        key: "composer_fallback_ready",
        passed: fallbackReadiness.passed,
        details: fallbackReadiness.details
      },
      {
        key: "candidate_identification_run_recent",
        passed: Boolean(latestCandidateRun),
        details: latestCandidateRun
          ? "A completed candidate-identification run is available for optional launch diagnostics"
          : "No completed candidate-identification run is available; run is optional and does not block launch"
      }
    ];

    const taxonomyChecks = checks.map((check) =>
      toLaunchCheckEvaluation({
        key: check.key,
        passed: check.passed,
        details: check.details,
        reasonCodes: check.reasonCodes,
        lane: check.lane,
        laneMode: check.laneMode,
        laneSource: check.laneSource
      })
    );
    const policyChecks = applyCampaignLaunchPolicyToChecks(taxonomyChecks, policyResolution);
    const taxonomy = buildLaunchCheckTaxonomyEnvelope(policyChecks);
    const hideCanonicalFromRequired =
      leadReadinessAggregation.selectedLane === "candidate" &&
      canonicalCheckTreatmentWhenCandidateSelected === "hide_from_required";

    const requiredGroups = taxonomy.groups
      .filter((group) => group.tier === "REQUIRED")
      .map((group) => {
        if (group.category !== "lead_readiness" || !hideCanonicalFromRequired) {
          return group;
        }
        const checksWithoutCanonical = group.checks.filter((check) => check.lane !== "canonical");
        return {
          ...group,
          checks: checksWithoutCanonical,
          total: checksWithoutCanonical.length,
          passed: checksWithoutCanonical.filter((check) => check.passed).length,
          failed: checksWithoutCanonical.filter((check) => !check.passed).length
        };
      });

    const optionalGroups = taxonomy.groups
      .filter((group) => group.tier === "OPTIONAL")
      .map((group) => {
        if (group.category !== "lead_readiness" || !hideCanonicalFromRequired) {
          return group;
        }
        const canonicalLeadChecks = policyChecks.filter(
          (check) => check.category === "lead_readiness" && check.lane === "canonical"
        );
        if (canonicalLeadChecks.length === 0) {
          return group;
        }
        const mergedChecks = [...group.checks, ...canonicalLeadChecks.map((check) => ({ ...check, tier: "OPTIONAL" as const }))];
        return {
          ...group,
          checks: mergedChecks,
          total: mergedChecks.length,
          passed: mergedChecks.filter((check) => check.passed).length,
          failed: mergedChecks.filter((check) => !check.passed).length
        };
      });

    const optionalSummary = {
      totalGroups: optionalGroups.length,
      passedGroups: optionalGroups.filter((group) => group.failed === 0).length,
      failedGroups: optionalGroups.filter((group) => group.failed > 0).length,
      totalChecks: optionalGroups.reduce((acc, group) => acc + group.total, 0),
      passedChecks: optionalGroups.reduce((acc, group) => acc + group.passed, 0),
      failedChecks: optionalGroups.reduce((acc, group) => acc + group.failed, 0)
    };

    const requiredPassed = requiredGroups.every((group) => group.failed === 0);

    return {
      campaignId,
      passed: requiredPassed,
      requiredPassed,
      checks,
      taxonomy,
      requiredGroups,
      optionalGroups,
      optionalSummary,
      dualOutputBridgeContract: {
        id: LAUNCH_CHECK_DUAL_OUTPUT_BRIDGE_CONTRACT.id,
        canonicalSource: LAUNCH_CHECK_DUAL_OUTPUT_BRIDGE_CONTRACT.canonicalSource,
        compatibilityOutput: LAUNCH_CHECK_DUAL_OUTPUT_BRIDGE_CONTRACT.compatibilityOutput,
        preferredInterpretationPath: LAUNCH_CHECK_DUAL_OUTPUT_BRIDGE_CONTRACT.preferredInterpretationPath,
        deprecationWindow: LAUNCH_CHECK_DUAL_OUTPUT_BRIDGE_CONTRACT.deprecationWindow,
        adapterExitCriteria: LAUNCH_CHECK_DUAL_OUTPUT_BRIDGE_CONTRACT.adapterExitCriteria,
        stabilityGuarantees: LAUNCH_CHECK_DUAL_OUTPUT_BRIDGE_CONTRACT.stabilityGuarantees
      },
      authorityBoundary: {
        launchAuthority: "live_campaign_lifecycle_only",
        sandboxAuthority: "advisory_only_no_dispatch",
        sandboxReplacesLiveLifecycle: false,
        v15PolicyBoundary: "required_and_promoted_required_checks_gate_approval_and_activation"
      },
      policyContract: {
        id: policyResolution.contract.id,
        promotedOptionalCategories: policyResolution.promotedOptionalCategories,
        promotedOptionalCheckKeys: policyResolution.promotedOptionalCheckKeys,
        requiredCategories: policyResolution.requiredCategories,
        optionalCategories: policyResolution.optionalCategories,
        metadata: policyResolution.contract.metadata
      },
      leadReadinessMode: policyResolution.leadReadinessMode,
      leadReadinessAggregation: {
        mode: leadReadinessAggregation.aggregationMode,
        selectedLane: leadReadinessAggregation.selectedLane,
        canonicalLanePassed: leadReadinessAggregation.canonicalLanePassed,
        candidateLanePassed: leadReadinessAggregation.candidateLanePassed
      },
      leadReadinessPriority,
      canonicalCheckTreatmentWhenCandidateSelected,
      leadReadinessDiagnostics: {
        selectedLane: leadReadinessAggregation.selectedLane,
        canonicalFailuresRetainedForAuditability:
          canonicalCheckTreatmentWhenCandidateSelected === "hide_from_required",
        canonicalFailuresWhenCandidateSelected
      },
      candidateFirstEligible: policyResolution.candidateFirstEligible,
      rolloutFlagState: policyResolution.rolloutFlagState,
      rolloutObservabilityTags: policyResolution.observabilityTags
    };
  }

  private aggregateLeadReadinessChecksForLaneMode(input: {
    laneMode: LeadReadinessLaneMode;
    canonicalChecks: DraftLaunchCheck[];
    candidateChecks: DraftLaunchCheck[];
  }): LeadReadinessAggregationResult {
    const canonicalLanePassed = this.evaluateLaneRequiredChecksPassed(input.canonicalChecks);
    const candidateLanePassed = this.evaluateLaneRequiredChecksPassed(input.candidateChecks);

    if (input.laneMode === "CANONICAL_ONLY") {
      return {
        checks: input.canonicalChecks,
        selectedLane: "canonical",
        canonicalLanePassed,
        candidateLanePassed,
        aggregationMode: input.laneMode
      };
    }
    if (input.laneMode === "CANDIDATE_ONLY") {
      return {
        checks: input.candidateChecks,
        selectedLane: "candidate",
        canonicalLanePassed,
        candidateLanePassed,
        aggregationMode: input.laneMode
      };
    }

    // CANONICAL_OR_CANDIDATE semantics with candidate-first priority:
    // if candidate lane passes, prefer candidate as effective required evidence
    // and suppress canonical required-evidence dominance.
    if (candidateLanePassed) {
      return {
        checks: input.candidateChecks,
        selectedLane: "candidate",
        canonicalLanePassed,
        candidateLanePassed,
        aggregationMode: input.laneMode
      };
    }

    if (canonicalLanePassed) {
      return {
        checks: input.canonicalChecks,
        selectedLane: "canonical",
        canonicalLanePassed,
        candidateLanePassed,
        aggregationMode: input.laneMode
      };
    }

    // If neither lane passes, keep both lanes in output for transparent failure evidence.
    return {
      checks: [...input.canonicalChecks, ...input.candidateChecks],
      selectedLane: "none",
      canonicalLanePassed,
      candidateLanePassed,
      aggregationMode: input.laneMode
    };
  }

  private evaluateLaneRequiredChecksPassed(checks: DraftLaunchCheck[]): boolean {
    return checks.every((check) => check.passed);
  }

  private evaluateCanonicalLeadReadinessChecks(input: {
    selectedContactsCount: number;
    materializedContactIdsCount: number;
    materializationReasonCodes: string[];
    materializationNeeded: boolean;
    campaignStatus: CampaignStatus;
    provenanceMissingCount: number;
    sendabilityRatio: number;
    minSendabilityScore: number;
    confidenceThresholdMissCount: number;
    confidenceAverage: number;
    minConfidenceScore: number;
    suppressionMatchesCount: number;
    duplicateEmailCount: number;
    materializationComplete: boolean;
    materializationStatus: string;
    laneMode: LeadReadinessLaneMode;
  }): DraftLaunchCheck[] {
    const suppressionDuplicateInvariant = this.evaluateSharedSuppressionDuplicateInvariant({
      itemCount: input.selectedContactsCount,
      suppressionMatchesCount: input.suppressionMatchesCount,
      duplicateCount: input.duplicateEmailCount,
      emptyEvidenceDetails: "Cannot evaluate suppression and duplicate checks without selected contacts",
      duplicateReasonCode: "duplicate_checks_failed"
    });

    return [
      {
        key: "contacts_available_via_allowed_source",
        passed: input.selectedContactsCount > 0,
        details:
          input.selectedContactsCount > 0
            ? input.materializedContactIdsCount > 0
              ? `Contacts available via live materialization evidence (${input.selectedContactsCount})`
              : `Contacts available via canonical import substrate (${input.selectedContactsCount})`
            : "No contacts available via canonical import or approved live materialization",
        reasonCodes:
          input.selectedContactsCount > 0
            ? []
            : this.normalizeReasonCodes([
                ...(input.materializationReasonCodes.length > 0
                  ? input.materializationReasonCodes
                  : ["contacts_unavailable_via_allowed_source"]),
                ...(input.campaignStatus !== CampaignStatus.AWAITING_LAUNCH_CHECKS && input.materializationNeeded
                  ? ["materialization_evidence_missing_for_non_awaiting_status"]
                  : [])
              ]),
        lane: "canonical",
        laneMode: input.laneMode,
        laneSource:
          input.materializedContactIdsCount > 0 ? "live_materialization_selected_contacts" : "canonical_contacts"
      },
      {
        key: "lead_provenance_complete",
        passed: input.selectedContactsCount > 0 && input.provenanceMissingCount === 0,
        details:
          input.selectedContactsCount === 0
            ? "Cannot evaluate provenance completeness without selected contacts"
            : input.provenanceMissingCount === 0
              ? "Selected contacts have provenance-complete canonical records"
              : `${input.provenanceMissingCount} selected contacts are missing canonical provenance`,
        reasonCodes:
          input.selectedContactsCount > 0 && input.provenanceMissingCount === 0
            ? []
            : ["lead_provenance_incomplete"],
        lane: "canonical",
        laneMode: input.laneMode,
        laneSource: "canonical_contacts"
      },
      {
        key: "lead_sendability_threshold_met",
        passed: input.selectedContactsCount > 0 && input.sendabilityRatio >= input.minSendabilityScore,
        details:
          input.selectedContactsCount === 0
            ? "Cannot evaluate sendability threshold without selected contacts"
            : `sendabilityRatio=${input.sendabilityRatio.toFixed(2)} (required>=${input.minSendabilityScore.toFixed(2)})`,
        reasonCodes:
          input.selectedContactsCount > 0 && input.sendabilityRatio >= input.minSendabilityScore
            ? []
            : ["minimum_sendability_score_not_met"],
        lane: "canonical",
        laneMode: input.laneMode,
        laneSource: "canonical_contacts"
      },
      {
        key: "lead_quality_threshold_met",
        passed:
          input.selectedContactsCount > 0 &&
          input.confidenceThresholdMissCount === 0 &&
          input.confidenceAverage >= input.minConfidenceScore,
        details:
          input.selectedContactsCount === 0
            ? "Cannot evaluate confidence threshold without selected contacts"
            : `confidenceAverage=${input.confidenceAverage.toFixed(2)} (required>=${input.minConfidenceScore.toFixed(2)}); belowThresholdCount=${input.confidenceThresholdMissCount}`,
        reasonCodes:
          input.selectedContactsCount > 0 &&
          input.confidenceThresholdMissCount === 0 &&
          input.confidenceAverage >= input.minConfidenceScore
            ? []
            : ["minimum_confidence_score_not_met"],
        lane: "canonical",
        laneMode: input.laneMode,
        laneSource: "canonical_contacts"
      },
      {
        key: "lead_suppression_duplicate_checks_passed",
        passed: suppressionDuplicateInvariant.passed,
        details: suppressionDuplicateInvariant.details,
        reasonCodes: suppressionDuplicateInvariant.reasonCodes,
        lane: "canonical",
        laneMode: input.laneMode,
        laneSource: "canonical_contacts"
      },
      {
        key: "lead_materialization_complete",
        passed: input.materializationComplete,
        details:
          input.materializationComplete
            ? input.materializationNeeded
              ? `Lead readiness materialization complete with status ${input.materializationStatus}`
              : "Lead readiness materialization complete (not required because canonical contacts already exist)"
            : "Lead readiness blocked: materialization required but incomplete or blocked",
        reasonCodes: input.materializationComplete
          ? []
          : this.normalizeReasonCodes([
              ...(input.materializationReasonCodes.length > 0
                ? input.materializationReasonCodes
                : ["lead_materialization_incomplete"]),
              ...(input.campaignStatus !== CampaignStatus.AWAITING_LAUNCH_CHECKS && input.materializationNeeded
                ? ["materialization_not_invoked_outside_awaiting_launch_checks"]
                : [])
            ]),
        lane: "canonical",
        laneMode: input.laneMode,
        laneSource: "lead_materialization_status"
      }
    ];
  }

  private evaluateCandidateLeadReadinessChecks(input: {
    candidateItemsCount: number;
    candidateProvenanceMissingCount: number;
    candidateSendabilityRatio: number;
    minSendabilityScore: number;
    candidateConfidenceThresholdMissCount: number;
    candidateConfidenceAverage: number;
    minConfidenceScore: number;
    candidateSuppressionMatchesCount: number;
    candidateDuplicateContactCount: number;
    materializationComplete: boolean;
    materializationStatus: string;
    materializationReasonCodes: string[];
    laneMode: LeadReadinessLaneMode;
  }): DraftLaunchCheck[] {
    const suppressionDuplicateInvariant = this.evaluateSharedSuppressionDuplicateInvariant({
      itemCount: input.candidateItemsCount,
      suppressionMatchesCount: input.candidateSuppressionMatchesCount,
      duplicateCount: input.candidateDuplicateContactCount,
      emptyEvidenceDetails: "Cannot evaluate candidate suppression and duplicate checks without candidate-lane evidence",
      duplicateReasonCode: "candidate_duplicate_checks_failed"
    });

    const candidateSubstrateReady =
      input.candidateItemsCount > 0 &&
      input.candidateProvenanceMissingCount === 0 &&
      input.candidateSendabilityRatio >= input.minSendabilityScore &&
      input.candidateConfidenceThresholdMissCount === 0 &&
      input.candidateConfidenceAverage >= input.minConfidenceScore &&
      suppressionDuplicateInvariant.passed;

    const canonicalMaterializationDiagnosticCodes =
      input.materializationComplete || input.materializationReasonCodes.length === 0
        ? []
        : this.normalizeReasonCodes(
            input.materializationReasonCodes.map((code) => `canonical_materialization_diagnostic:${code}`)
          );

    return [
      {
        key: "candidate_provenance_complete",
        passed: input.candidateItemsCount > 0 && input.candidateProvenanceMissingCount === 0,
        details:
          input.candidateItemsCount === 0
            ? "Cannot evaluate candidate provenance completeness without candidate-lane evidence"
            : input.candidateProvenanceMissingCount === 0
              ? "Candidate-lane records include provenance-complete evidence"
              : `${input.candidateProvenanceMissingCount} candidate-lane records are missing provenance evidence`,
        reasonCodes:
          input.candidateItemsCount > 0 && input.candidateProvenanceMissingCount === 0
            ? []
            : ["candidate_provenance_incomplete"],
        lane: "candidate",
        laneMode: input.laneMode,
        laneSource: "lead_materialization_candidate_source_path"
      },
      {
        key: "candidate_sendability_threshold_met",
        passed: input.candidateItemsCount > 0 && input.candidateSendabilityRatio >= input.minSendabilityScore,
        details:
          input.candidateItemsCount === 0
            ? "Cannot evaluate candidate sendability threshold without candidate-lane evidence"
            : `candidateSendabilityRatio=${input.candidateSendabilityRatio.toFixed(2)} (required>=${input.minSendabilityScore.toFixed(2)})`,
        reasonCodes:
          input.candidateItemsCount > 0 && input.candidateSendabilityRatio >= input.minSendabilityScore
            ? []
            : ["candidate_minimum_sendability_score_not_met"],
        lane: "candidate",
        laneMode: input.laneMode,
        laneSource: "lead_materialization_candidate_source_path"
      },
      {
        key: "candidate_quality_threshold_met",
        passed:
          input.candidateItemsCount > 0 &&
          input.candidateConfidenceThresholdMissCount === 0 &&
          input.candidateConfidenceAverage >= input.minConfidenceScore,
        details:
          input.candidateItemsCount === 0
            ? "Cannot evaluate candidate quality threshold without candidate-lane evidence"
            : `candidateConfidenceAverage=${input.candidateConfidenceAverage.toFixed(2)} (required>=${input.minConfidenceScore.toFixed(2)}); belowThresholdCount=${input.candidateConfidenceThresholdMissCount}`,
        reasonCodes:
          input.candidateItemsCount > 0 &&
          input.candidateConfidenceThresholdMissCount === 0 &&
          input.candidateConfidenceAverage >= input.minConfidenceScore
            ? []
            : ["candidate_minimum_confidence_score_not_met"],
        lane: "candidate",
        laneMode: input.laneMode,
        laneSource: "lead_materialization_candidate_source_path"
      },
      {
        key: "candidate_suppression_duplicate_checks_passed",
        passed: suppressionDuplicateInvariant.passed,
        details: suppressionDuplicateInvariant.details,
        reasonCodes: suppressionDuplicateInvariant.reasonCodes,
        lane: "candidate",
        laneMode: input.laneMode,
        laneSource: "lead_materialization_candidate_source_path"
      },
      {
        key: "candidate_handoff_readiness_complete",
        passed: candidateSubstrateReady,
        details: candidateSubstrateReady
          ? `Candidate handoff readiness complete from candidate-lane substrate evidence; canonical materialization status=${input.materializationStatus} (diagnostic only)`
          : input.candidateItemsCount === 0
            ? "Candidate handoff readiness incomplete: candidate-lane evidence not found"
            : "Candidate handoff readiness incomplete: candidate-lane substrate evidence did not satisfy required provenance/safety/sendability thresholds",
        reasonCodes: candidateSubstrateReady
          ? []
          : this.normalizeReasonCodes([
              "candidate_handoff_substrate_not_ready",
              ...canonicalMaterializationDiagnosticCodes
            ]),
        lane: "candidate",
        laneMode: input.laneMode,
        laneSource: "candidate_handoff_materialization_evidence"
      }
    ];
  }

  private evaluateSharedSuppressionDuplicateInvariant(input: {
    itemCount: number;
    suppressionMatchesCount: number;
    duplicateCount: number;
    emptyEvidenceDetails: string;
    duplicateReasonCode: string;
  }): Pick<LaunchCheckEvaluation, "passed" | "details" | "reasonCodes"> {
    if (input.itemCount === 0) {
      return {
        passed: false,
        details: input.emptyEvidenceDetails,
        reasonCodes: ["suppression_duplicate_evidence_missing"]
      };
    }

    return {
      passed: input.suppressionMatchesCount === 0 && input.duplicateCount === 0,
      details: `suppressionMatches=${input.suppressionMatchesCount}; duplicates=${input.duplicateCount}`,
      reasonCodes:
        input.suppressionMatchesCount === 0 && input.duplicateCount === 0
          ? []
          : this.normalizeReasonCodes([
              ...(input.suppressionMatchesCount > 0 ? ["suppression_checks_failed"] : []),
              ...(input.duplicateCount > 0 ? [input.duplicateReasonCode] : [])
            ])
    };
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

  async materializeLeadsNow(campaignId: string, context: TenantRequestContext) {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      select: { id: true }
    });
    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    await this.leadMaterializationService.materializeForExecution({
      campaignId,
      surface: "LIVE_LAUNCH",
      requestedBy: context.principalId ?? "campaigns.materializeLeadsNow"
    });

    const summary = await this.getMaterializationSummary(campaignId);
    await this.writeCampaignEvent(campaignId, "materialization_requested", context, {
      materializationRunId: summary.latestRun?.materializationRunId ?? null,
      materializationStatus: summary.latestRun?.materializationStatus ?? null,
      reasonCodes: summary.reasonCodes
    });

    return summary;
  }

  async getMaterializationSummary(campaignId: string) {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      select: { id: true }
    });
    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    const latestRun = await (prisma as any).leadMaterializationRun.findFirst({
      where: {
        campaignId,
        surface: "LIVE_LAUNCH"
      },
      orderBy: [{ createdAt: "desc" }]
    });

    const reasonCodes = this.normalizeReasonCodes(
      Array.isArray(latestRun?.reasonCodes)
        ? latestRun.reasonCodes.map((code: unknown) => String(code))
        : []
    );

    return {
      campaignId,
      latestRun: latestRun
        ? {
            materializationRunId: String(latestRun.id),
            materializationStatus: String(latestRun.status),
            createdAt: latestRun.createdAt instanceof Date ? latestRun.createdAt.toISOString() : null,
            reasonCodes
          }
        : null,
      reasonCodes
    };
  }

  async approveCampaign(campaignId: string, context: TenantRequestContext) {
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    if (
      campaign.status !== CampaignStatus.DRAFT &&
      campaign.status !== CampaignStatus.AWAITING_LAUNCH_CHECKS
    ) {
      throw new BadRequestException("Campaign cannot be approved from current status");
    }

    const launchChecks = await this.runLaunchChecks(campaignId);
    const gateEvaluation = this.evaluateLifecycleGateBlocking(launchChecks);
    if (gateEvaluation.blocked) {
      throw new BadRequestException({
        message: "Campaign cannot reach APPROVED without passing launch checks",
        blockingReasonCodes: gateEvaluation.blockingReasonCodes,
        failedRequiredGroups: gateEvaluation.failedRequiredGroups,
        failedPromotedChecks: gateEvaluation.failedPromotedChecks,
        failedRequiredChecks: gateEvaluation.failedRequiredChecks,
        failedChecks: gateEvaluation.compatibilityFailedChecks,
        requiredPassed: gateEvaluation.requiredPassed,
        compatibilityPassed: launchChecks.passed
      });
    }

    const approved = await prisma.campaign.update({
      where: { id: campaignId },
      data: {
        status: CampaignStatus.APPROVED,
        reviewDate: new Date()
      }
    });

    await this.writeCampaignEvent(approved.id, "campaign_approved", context, {
      status: approved.status,
      lifecycleAudit: {
        approvedBy: context.principalId ?? null,
        approvedByType: context.principalType,
        tenantId: context.tenantId ?? null,
        clientId: campaign.clientId ?? null,
        campaignType: campaign.campaignType,
        policyContractId: launchChecks.policyContract?.id ?? null,
        leadReadinessMode: launchChecks.leadReadinessMode ?? null,
        leadReadinessAggregation: launchChecks.leadReadinessAggregation ?? null,
        requiredPassed: launchChecks.requiredPassed ?? null,
        requiredGroupCategories: Array.isArray(launchChecks.requiredGroups)
          ? launchChecks.requiredGroups.map((group: { category?: string }) => group.category ?? "unknown")
          : [],
        promotedRequiredCheckKeys: Array.isArray(launchChecks.policyContract?.promotedOptionalCheckKeys)
          ? launchChecks.policyContract.promotedOptionalCheckKeys
          : [],
        rolloutObservabilityTags: Array.isArray(launchChecks.rolloutObservabilityTags)
          ? launchChecks.rolloutObservabilityTags
          : []
      }
    });

    return approved;
  }

  async activateCampaign(campaignId: string, context: TenantRequestContext) {
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    if (campaign.status !== CampaignStatus.APPROVED && campaign.status !== CampaignStatus.PAUSED) {
      throw new BadRequestException("Campaign can only be activated from APPROVED or PAUSED");
    }

    const launchChecks = await this.runLaunchChecks(campaignId);
    const gateEvaluation = this.evaluateLifecycleGateBlocking(launchChecks);
    if (gateEvaluation.blocked) {
      throw new BadRequestException({
        message: "Campaign cannot be activated until launch checks pass",
        blockingReasonCodes: gateEvaluation.blockingReasonCodes,
        failedRequiredGroups: gateEvaluation.failedRequiredGroups,
        failedPromotedChecks: gateEvaluation.failedPromotedChecks,
        failedRequiredChecks: gateEvaluation.failedRequiredChecks,
        failedChecks: gateEvaluation.compatibilityFailedChecks,
        requiredPassed: gateEvaluation.requiredPassed,
        compatibilityPassed: launchChecks.passed
      });
    }

    const activatedAt = campaign.launchDate ?? new Date();
    const windowEnd = new Date(activatedAt.getTime() + campaign.minimumEvaluationDays * 24 * 60 * 60 * 1000);

    const activated = await prisma.$transaction(async (tx) => {
      const updatedCampaign = await tx.campaign.update({
        where: { id: campaignId },
        data: {
          status: CampaignStatus.ACTIVE,
          launchDate: activatedAt,
          freezeUntilAt: windowEnd
        },
        include: { evaluationWindow: true }
      });

      await tx.campaignEvaluationWindow.upsert({
        where: { campaignId },
        create: {
          campaignId,
          status: EvaluationWindowStatus.ACTIVE,
          startsAt: activatedAt,
          endsAt: windowEnd,
          minimumSentThreshold: campaign.minimumEvaluationSentCount,
          currentSentCount: 0
        },
        update: {
          status: EvaluationWindowStatus.ACTIVE,
          startsAt: activatedAt,
          endsAt: windowEnd,
          minimumSentThreshold: campaign.minimumEvaluationSentCount
        }
      });

      return updatedCampaign;
    });

    await this.writeCampaignEvent(activated.id, "campaign_activated", context, {
      status: activated.status,
      launchDate: activated.launchDate?.toISOString(),
      lifecycleAudit: {
        activatedBy: context.principalId ?? null,
        activatedByType: context.principalType,
        tenantId: context.tenantId ?? null,
        clientId: campaign.clientId ?? null,
        campaignType: campaign.campaignType,
        policyContractId: launchChecks.policyContract?.id ?? null,
        leadReadinessMode: launchChecks.leadReadinessMode ?? null,
        leadReadinessAggregation: launchChecks.leadReadinessAggregation ?? null,
        requiredPassed: launchChecks.requiredPassed ?? null,
        requiredGroupCategories: Array.isArray(launchChecks.requiredGroups)
          ? launchChecks.requiredGroups.map((group: { category?: string }) => group.category ?? "unknown")
          : [],
        promotedRequiredCheckKeys: Array.isArray(launchChecks.policyContract?.promotedOptionalCheckKeys)
          ? launchChecks.policyContract.promotedOptionalCheckKeys
          : [],
        rolloutObservabilityTags: Array.isArray(launchChecks.rolloutObservabilityTags)
          ? launchChecks.rolloutObservabilityTags
          : []
      }
    });
    await this.writeCampaignEvent(activated.id, "freeze_started", context, {
      freezeUntilAt: windowEnd.toISOString(),
      minimumSentThreshold: campaign.minimumEvaluationSentCount
    });

    return this.getCampaign(campaignId);
  }

  async pauseCampaign(campaignId: string, context: TenantRequestContext) {
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }
    if (campaign.status !== CampaignStatus.ACTIVE) {
      throw new BadRequestException("Campaign can only be paused from ACTIVE");
    }

    const paused = await prisma.campaign.update({
      where: { id: campaignId },
      data: { status: CampaignStatus.PAUSED }
    });

    await this.writeCampaignEvent(paused.id, "campaign_paused", context, {
      status: paused.status
    });

    return paused;
  }

  async completeCampaign(campaignId: string, context: TenantRequestContext) {
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }
    if (campaign.status !== CampaignStatus.ACTIVE && campaign.status !== CampaignStatus.PAUSED) {
      throw new BadRequestException("Campaign can only be completed from ACTIVE or PAUSED");
    }

    const completed = await prisma.$transaction(async (tx) => {
      const updatedCampaign = await tx.campaign.update({
        where: { id: campaignId },
        data: { status: CampaignStatus.COMPLETED }
      });

      const activeWindow = await tx.campaignEvaluationWindow.findUnique({ where: { campaignId } });
      if (activeWindow?.status === EvaluationWindowStatus.ACTIVE) {
        await tx.campaignEvaluationWindow.update({
          where: { campaignId },
          data: {
            status: EvaluationWindowStatus.COMPLETED,
            endsAt: new Date()
          }
        });
      }

      return updatedCampaign;
    });

    await this.writeCampaignEvent(completed.id, "campaign_completed", context, {
      status: completed.status
    });
    await this.writeCampaignEvent(completed.id, "freeze_completed", context, {
      completedAt: new Date().toISOString()
    });

    return this.getCampaign(campaignId);
  }

  async overrideProtectedFields(
    campaignId: string,
    dto: OverrideCampaignProtectedFieldsDto,
    context: TenantRequestContext
  ) {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: { evaluationWindow: true }
    });
    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    if (campaign.evaluationWindow?.status !== EvaluationWindowStatus.ACTIVE) {
      throw new BadRequestException("Protected field override is only valid during active evaluation windows");
    }

    if (dto.offerProfileId || dto.sequencePresetId) {
      await this.assertApprovedReferences({
        offerProfileId: dto.offerProfileId,
        sequencePresetId: dto.sequencePresetId
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.campaign.update({
        where: { id: campaignId },
        data: {
          icpDefinition: this.toJsonInput(dto.icpDefinition),
          offerProfileId: dto.offerProfileId,
          sequencePresetId: dto.sequencePresetId,
          templateSet: this.toJsonInput(
            this.withPrimaryTemplates(dto.templateSet, dto.primaryTemplateIds, campaign.templateSet)
          )
        },
        include: {
          evaluationWindow: true
        }
      });

      await tx.campaignEvaluationWindow.update({
        where: { campaignId },
        data: {
          status: EvaluationWindowStatus.OVERRIDDEN,
          overrideReason: dto.overrideReason,
          overriddenBy: dto.reviewedBy ?? context.principalId
        }
      });

      return next;
    });

    await this.writeCampaignEvent(campaignId, "freeze_overridden", context, {
      overrideReason: dto.overrideReason,
      reviewedBy: dto.reviewedBy ?? context.principalId
    });

    return this.getCampaign(updated.id);
  }

  async deleteCampaign(campaignId: string, context: TenantRequestContext) {
    const existing = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!existing) {
      throw new NotFoundException("Campaign not found");
    }
    if (existing.status === CampaignStatus.ACTIVE) {
      throw new BadRequestException("Cannot delete an ACTIVE campaign");
    }

    await prisma.campaign.delete({ where: { id: campaignId } });

    await this.writeCampaignEvent(campaignId, "campaign_deleted", context, {
      campaignName: existing.campaignName
    });

    return {
      id: campaignId,
      deleted: true
    };
  }

  private async assertDependencyGraph(input: {
    campaignType: CampaignType;
    clientId?: string;
    clientProfileId: string;
    playbookId: string;
    offerProfileId: string;
    sequencePresetId: string;
  }): Promise<{ ownerAccountType: TenantAccountType | null }> {
    const [client, clientProfile, offer, playbook, sequencePreset] = await Promise.all([
      input.clientId ? prisma.client.findUnique({ where: { id: input.clientId } }) : Promise.resolve(null),
      prisma.clientProfile.findUnique({ where: { id: input.clientProfileId } }),
      prisma.offerProfile.findUnique({ where: { id: input.offerProfileId } }),
      prisma.industryPlaybook.findUnique({ where: { id: input.playbookId } }),
      prisma.sequencePreset.findUnique({ where: { id: input.sequencePresetId } })
    ]);

    if (input.clientId) {
      if (!client) {
        throw new BadRequestException("Campaign client dependency is invalid");
      }
      if (client.status === ClientStatus.INACTIVE) {
        throw new BadRequestException("Campaign client dependency is archived/inactive");
      }
    }

    if (!clientProfile) {
      throw new BadRequestException("Campaign client profile dependency is invalid");
    }
    if (!offer) {
      throw new BadRequestException("Campaign offer dependency is invalid");
    }

    if (input.campaignType === CampaignType.AGENCY) {
      if (!input.clientId) {
        throw new BadRequestException("Agency campaign requires client dependency context");
      }
      if (clientProfile.clientId !== input.clientId) {
        throw new BadRequestException("Campaign client profile dependency is invalid");
      }
      if (offer.clientId !== input.clientId) {
        throw new BadRequestException("Campaign offer dependency is invalid");
      }
    }

    if (input.campaignType === CampaignType.BUSINESS) {
      if (clientProfile.clientId !== offer.clientId) {
        throw new BadRequestException("Business campaign dependencies must share consistent client lineage");
      }
    }

    if (!playbook) {
      throw new BadRequestException("Campaign playbook dependency is invalid");
    }
    if (!sequencePreset) {
      throw new BadRequestException("Campaign sequence preset dependency is invalid");
    }

    return {
      ownerAccountType: client?.tenantAccountType ?? null
    };
  }

  private async resolveSendingIdentityForMutation(input: {
    sendingIdentityId: string;
    campaignType: CampaignType;
    campaignClientId?: string;
    context: TenantRequestContext;
  }) {
    const sendingIdentity = await prisma.sendingIdentity.findUnique({ where: { id: input.sendingIdentityId } });
    if (!sendingIdentity) {
      throw new BadRequestException("Selected sending identity was not found");
    }

    const scopedClientId = input.context.scopedClientId ?? input.context.clientId ?? null;
    if (scopedClientId && sendingIdentity.clientId !== scopedClientId) {
      throw new ForbiddenException("Selected sending identity is outside scoped client boundary");
    }

    if (input.campaignClientId && sendingIdentity.clientId !== input.campaignClientId) {
      throw new BadRequestException("Selected sending identity must belong to the campaign client");
    }

    const ready = this.isSendingIdentityLaunchReady(sendingIdentity);
    if (!ready) {
      throw new BadRequestException("Selected sending identity is not DNS/operationally ready for launch");
    }

    return sendingIdentity;
  }

  private isSendingIdentityLaunchReady(identity: {
    status: SendingIdentityStatus;
    spfStatus: boolean;
    dkimStatus: boolean;
    dmarcStatus: boolean;
    warmupState: WarmupState;
    reputationStatus: ReputationStatus;
  }): boolean {
    const statusReady =
      identity.status === SendingIdentityStatus.AUTHENTICATED ||
      identity.status === SendingIdentityStatus.WARMING ||
      identity.status === SendingIdentityStatus.ACTIVE;
    return (
      statusReady &&
      identity.spfStatus &&
      identity.dkimStatus &&
      identity.dmarcStatus &&
      (identity.warmupState === WarmupState.WARMING || identity.warmupState === WarmupState.WARMED) &&
      identity.reputationStatus !== ReputationStatus.CRITICAL
    );
  }

  private async resolveReadySendingIdentityForLaunch(campaign: {
    sendingIdentityId: string | null;
    clientId: string | null;
  }) {
    if (!campaign.sendingIdentityId) {
      return null;
    }
    const sendingIdentity = await prisma.sendingIdentity.findUnique({ where: { id: campaign.sendingIdentityId } });
    if (!sendingIdentity) {
      return null;
    }
    if (campaign.clientId && sendingIdentity.clientId !== campaign.clientId) {
      return null;
    }
    return this.isSendingIdentityLaunchReady(sendingIdentity) ? sendingIdentity : null;
  }

  private assertCampaignClientScopeRules(input: {
    campaignType: CampaignType;
    clientId?: string | null;
    context: TenantRequestContext;
  }) {
    if (input.context.principalType !== "client") {
      return;
    }

    const effectiveClientId = input.context.clientId ?? input.context.tenantId;

    if (input.campaignType === CampaignType.BUSINESS) {
      throw new ForbiddenException("business_campaign_not_in_client_scope");
    }

    if (!effectiveClientId || !input.clientId || effectiveClientId !== input.clientId) {
      throw new ForbiddenException("agency_campaign_client_scope_mismatch");
    }
  }

  private normalizeReasonCodes(input: string[]): string[] {
    return Array.from(
      new Set(
        input
          .map((value) => String(value ?? "").trim())
          .filter((value) => value.length > 0)
      )
    );
  }

  private evaluateLifecycleGateBlocking(input: {
    passed: boolean;
    requiredPassed?: boolean;
    checks: Array<{ key: string; passed: boolean; reasonCodes?: string[]; details?: string }>;
    taxonomy?: {
      checks?: Array<{
        key: string;
        passed: boolean;
        tier?: "REQUIRED" | "OPTIONAL";
        category?: string;
        reasonCodes?: string[];
        details?: string;
        message?: string;
      }>;
      groups?: Array<{
        tier?: "REQUIRED" | "OPTIONAL";
        category?: string;
        total?: number;
        passed?: number;
        failed?: number;
      }>;
    };
    requiredGroups?: Array<{
      tier: "REQUIRED" | "OPTIONAL";
      category: string;
      total: number;
      passed: number;
      failed: number;
    }>;
  }) {
    const compatibilityFailedChecks = input.checks.filter((check) => !check.passed);
    const taxonomyChecks = Array.isArray(input.taxonomy?.checks) ? input.taxonomy.checks : [];
    const requiredChecks = taxonomyChecks.filter((check) => !check.passed && check.tier === "REQUIRED");

    const failedRequiredGroups = Array.isArray(input.requiredGroups)
      ? input.requiredGroups.filter((group) => group.failed > 0)
      : (Array.isArray(input.taxonomy?.groups)
          ? input.taxonomy.groups.filter((group) => group.tier === "REQUIRED" && Number(group.failed ?? 0) > 0)
          : []);

    const failedPromotedChecks = requiredChecks.filter(
      (check) => resolveLaunchCheckDefinition(check.key).tier === "OPTIONAL"
    );

    const requiredPassed =
      typeof input.requiredPassed === "boolean"
        ? input.requiredPassed
        : requiredChecks.length === 0;

    const blocked = !requiredPassed || failedRequiredGroups.length > 0 || failedPromotedChecks.length > 0;
    const failedRequiredChecks = requiredChecks.map((check) => ({
      key: check.key,
      passed: false,
      tier: check.tier ?? "REQUIRED",
      category: check.category ?? resolveLaunchCheckDefinition(check.key).category,
      details: check.details ?? check.message ?? null,
      reasonCodes: check.reasonCodes ?? []
    }));

    return {
      blocked,
      requiredPassed,
      failedRequiredGroups,
      failedPromotedChecks: failedPromotedChecks.map((check) => ({
        key: check.key,
        category: check.category ?? resolveLaunchCheckDefinition(check.key).category,
        details: check.details ?? check.message ?? null,
        reasonCodes: check.reasonCodes ?? []
      })),
      failedRequiredChecks,
      compatibilityFailedChecks,
      blockingReasonCodes: this.extractBlockingReasonCodes(
        failedRequiredChecks.length > 0 ? failedRequiredChecks : compatibilityFailedChecks
      )
    };
  }

  private extractBlockingReasonCodes(
    checks: Array<{
      key: string;
      passed: boolean;
      reasonCodes?: string[];
      tier?: "REQUIRED" | "OPTIONAL";
      category?: string;
    }>
  ): string[] {
    return this.normalizeReasonCodes(
      checks
        .filter((check) => !check.passed)
        .filter((check) => (check.tier ? check.tier === "REQUIRED" : true))
        .flatMap((check) => {
          const definition = resolveLaunchCheckDefinition(check.key);
          const effectiveTier = check.tier ?? definition.tier;
          const effectiveCategory = check.category ?? definition.category;
          const requiredOrigin =
            effectiveTier === "REQUIRED" && definition.tier === "OPTIONAL"
              ? "promoted_optional"
              : "default_required";

          return [
            ...(Array.isArray(check.reasonCodes) && check.reasonCodes.length > 0
              ? check.reasonCodes
              : [`launch_check_failed:${check.key}`]),
            `launch_check_tier:${effectiveTier.toLowerCase()}`,
            `launch_check_category:${effectiveCategory}`,
            `launch_check_required_origin:${requiredOrigin}`
          ];
        })
    );
  }

  private async assertApprovedReferences(payload?: Record<string, unknown>) {
    if (!payload) return;

    const sequencePresetId =
      typeof payload.sequencePresetId === "string" ? payload.sequencePresetId : undefined;
    const offerProfileId = typeof payload.offerProfileId === "string" ? payload.offerProfileId : undefined;
    const templateIds = Array.isArray(payload.templateIds)
      ? payload.templateIds.filter((value): value is string => typeof value === "string")
      : [];

    if (sequencePresetId) {
      const preset = await prisma.sequencePreset.findUnique({ where: { id: sequencePresetId } });
      if (!preset || preset.status !== SequencePresetStatus.APPROVED) {
        throw new BadRequestException("Campaign must reference an APPROVED sequence preset");
      }
    }

    if (offerProfileId) {
      const offer = await prisma.offerProfile.findUnique({ where: { id: offerProfileId } });
      if (!offer || offer.status !== OfferStatus.APPROVED) {
        throw new BadRequestException("Campaign must reference an APPROVED offer profile");
      }
    }

    if (templateIds.length > 0) {
      const templates = await prisma.template.findMany({
        where: { id: { in: templateIds } },
        select: { id: true, status: true }
      });

      if (templates.length !== templateIds.length) {
        throw new BadRequestException("One or more referenced templates do not exist");
      }

      const invalidTemplate = templates.find((template) => template.status !== TemplateStatus.APPROVED);
      if (invalidTemplate) {
        throw new BadRequestException("Campaign must reference APPROVED templates only");
      }
    }
  }

  private async writeCampaignEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "campaign",
      entityId,
      eventType: moduleScope("campaigns", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }

  private toJsonInput(value: Record<string, unknown> | undefined): Prisma.InputJsonValue | undefined {
    if (value === undefined) {
      return undefined;
    }

    return value as Prisma.InputJsonValue;
  }

  private withPrimaryTemplates(
    templateSet: Record<string, unknown> | undefined,
    primaryTemplateIds: string[] | undefined,
    fallbackTemplateSet?: unknown
  ) {
    const baseTemplateSet: Record<string, unknown> =
      templateSet ??
      (this.isRecord(fallbackTemplateSet)
        ? { ...fallbackTemplateSet }
        : {});

    if (primaryTemplateIds === undefined) {
      return baseTemplateSet;
    }

    return {
      ...baseTemplateSet,
      primaryTemplateIds
    };
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  private resolveCompositionMode(input: {
    compositionPolicy: CampaignCompositionPolicy;
    personalizationMode: "MINIMAL" | "LIGHT" | "DEEP";
  }): "DETERMINISTIC_TEMPLATE" | "LLM_BOUNDED_PERSONALIZATION" | "LLM_HIGH_PERSONALIZATION" {
    if (input.compositionPolicy === CampaignCompositionPolicy.LLM_PREMIUM) {
      return input.personalizationMode === "DEEP"
        ? "LLM_HIGH_PERSONALIZATION"
        : "LLM_BOUNDED_PERSONALIZATION";
    }
    if (input.compositionPolicy === CampaignCompositionPolicy.LLM_BOUNDED) {
      return "LLM_BOUNDED_PERSONALIZATION";
    }
    return "DETERMINISTIC_TEMPLATE";
  }

  private isCopyReviewValidForMode(
    status: CopyReviewStatus | undefined,
    _mode: "DETERMINISTIC_TEMPLATE" | "LLM_BOUNDED_PERSONALIZATION" | "LLM_HIGH_PERSONALIZATION"
  ) {
    return status === CopyReviewStatus.PASS || status === CopyReviewStatus.WARNING;
  }

  private evaluateComposerPolicyConfigured(campaign: {
    compositionPolicy: CampaignCompositionPolicy;
    allowDeterministicFallback: boolean;
    maxPersonalizationDepth: "MINIMAL" | "LIGHT" | "DEEP" | null;
  }): { passed: boolean; details: string } {
    const policySet = campaign.compositionPolicy !== CampaignCompositionPolicy.NONE;
    if (!policySet) {
      return {
        passed: false,
        details: "Campaign composition policy is NONE; outbound composer policy must be configured"
      };
    }

    return {
      passed: true,
      details: `policy=${campaign.compositionPolicy}; fallback=${String(campaign.allowDeterministicFallback)}; maxDepth=${campaign.maxPersonalizationDepth ?? "n/a"}`
    };
  }

  private evaluateProviderReadiness(
    mode: "DETERMINISTIC_TEMPLATE" | "LLM_BOUNDED_PERSONALIZATION" | "LLM_HIGH_PERSONALIZATION"
  ): { passed: boolean; details: string } {
    if (mode === "DETERMINISTIC_TEMPLATE") {
      return {
        passed: true,
        details: "Provider readiness not required for deterministic composition mode"
      };
    }

    const llmMode = this.env.LLM_MODE;
    const policy = evaluateLlmModePolicy({
      env: this.env,
      domain: "composition",
      mode: llmMode
    });
    const enabled = this.env.LLM_ENABLED;
    if (!policy.policyCompliant) {
      return {
        passed: false,
        details: `LLM mode policy violation for ${mode} (${policy.violations.join(",")}); ${policy.summary}`
      };
    }
    if (!enabled || llmMode === "disabled") {
      return {
        passed: false,
        details: `LLM provider disabled for ${mode} (mode=${llmMode}, enabled=${String(enabled)}); ${policy.summary}`
      };
    }
    if (llmMode === "mock") {
      if (!policy.productionLiveCompliant) {
        return {
          passed: false,
          details: `LLM mock mode is wiring-ready but not production-live compliant for ${mode}; ${policy.summary}`
        };
      }
      return {
        passed: true,
        details: `LLM mock mode ready for ${mode}; ${policy.summary}`
      };
    }

    const apiKey = this.env.LLM_OPENAI_API_KEY?.trim();
    const envWithRouting = this.env as typeof this.env & {
      LLM_MODEL_ROUTING_ENABLED?: boolean;
      LLM_COMPOSITION_PRIMARY_MODEL?: string;
    };
    const model = envWithRouting.LLM_MODEL_ROUTING_ENABLED
      ? envWithRouting.LLM_COMPOSITION_PRIMARY_MODEL?.trim()
      : this.env.LLM_OPENAI_MODEL?.trim();
    const timeoutMs = this.env.LLM_OPENAI_TIMEOUT_MS;
    const reasons: string[] = [];
    if (!apiKey) reasons.push("missing_openai_api_key");
    if (!model) reasons.push("missing_openai_model");
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) reasons.push("invalid_openai_timeout");

    return {
      passed: reasons.length === 0,
      details:
        reasons.length === 0
          ? `LLM live provider ready (model=${model}, timeoutMs=${timeoutMs}); ${policy.summary}`
          : `LLM live provider not ready (${reasons.join(",")}); ${policy.summary}`
    };
  }

  private async evaluateTemplateResolutionReadiness(input: {
    playbookId: string;
    templateSet: unknown;
    stepDefinitions: unknown;
  }): Promise<{ passed: boolean; details: string }> {
    const primaryTemplateIds = this.readPrimaryTemplateIds(input.templateSet);
    if (primaryTemplateIds.length > 0) {
      const primary = await prisma.template.findFirst({
        where: {
          id: { in: primaryTemplateIds },
          playbookId: input.playbookId,
          status: TemplateStatus.APPROVED
        }
      });
      if (primary) {
        return {
          passed: true,
          details: `Template resolution path ready via campaign_primary (${primary.id})`
        };
      }
    }

    const recommendedTypes = this.readRecommendedTemplateTypes(input.stepDefinitions);
    const allowedTemplateTypes = recommendedTypes.filter((value): value is TemplateType =>
      Object.values(TemplateType).includes(value as TemplateType)
    );
    if (allowedTemplateTypes.length > 0) {
      const recommended = await prisma.template.findFirst({
        where: {
          playbookId: input.playbookId,
          status: TemplateStatus.APPROVED,
          templateType: { in: allowedTemplateTypes }
        }
      });
      if (recommended) {
        return {
          passed: true,
          details: `Template resolution path ready via step_recommended (${recommended.id})`
        };
      }
    }

    const anyApproved = await prisma.template.findFirst({
      where: {
        playbookId: input.playbookId,
        status: TemplateStatus.APPROVED
      }
    });
    if (anyApproved) {
      return {
        passed: true,
        details: `Template resolution path ready via playbook_approved (${anyApproved.id})`
      };
    }

    return {
      passed: false,
      details: "No approved template resolution path available for campaign"
    };
  }

  private async evaluateFallbackTemplateReadiness(playbookId: string): Promise<{ passed: boolean; details: string }> {
    const fallback = await prisma.template.findFirst({
      where: {
        playbookId,
        status: TemplateStatus.APPROVED,
        templateType: TemplateType.FIRST_TOUCH
      }
    });

    if (!fallback) {
      return {
        passed: false,
        details: "Deterministic fallback expected but no approved FIRST_TOUCH fallback template exists"
      };
    }

    return {
      passed: true,
      details: `Deterministic fallback template ready (${fallback.id})`
    };
  }

  private readPrimaryTemplateIds(templateSet: unknown): string[] {
    if (!this.isRecord(templateSet)) {
      return [];
    }
    const list = templateSet.primaryTemplateIds;
    if (!Array.isArray(list)) {
      return [];
    }
    return list.filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter(Boolean);
  }

  private readRecommendedTemplateTypes(stepDefinitions: unknown): string[] {
    if (!Array.isArray(stepDefinitions)) {
      return [];
    }

    const types = new Set<string>();
    for (const step of stepDefinitions) {
      if (!this.isRecord(step)) {
        continue;
      }
      const recommended = step.recommendedTemplateTypes;
      if (!Array.isArray(recommended)) {
        continue;
      }
      for (const value of recommended) {
        if (typeof value === "string" && value.trim().length > 0) {
          types.add(value.trim());
        }
      }
    }

    return [...types];
  }
}
