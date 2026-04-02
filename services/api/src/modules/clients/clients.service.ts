import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { CampaignStatus, ClientStatus, OfferStatus, QualificationResult, prisma, type Prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreateClientDto } from "./dto/create-client.dto";

type OnboardingStepKey =
  | "CLIENT_RECORD"
  | "CLIENT_PROFILE"
  | "SENDING_IDENTITY"
  | "QUALIFICATION_MAPPING"
  | "CAMPAIGN_DEPENDENCY";

type OnboardingStepStatus = "NOT_STARTED" | "IN_PROGRESS" | "BLOCKED" | "COMPLETE";
type OnboardingOverallStatus = "NOT_STARTED" | "IN_PROGRESS" | "BLOCKED" | "READY" | "LIVE";

type OnboardingStep = {
  key: OnboardingStepKey;
  status: OnboardingStepStatus;
  label: string;
  blockers: string[];
  nextActions: string[];
  supportingEntityIds?: string[];
};

@Injectable()
export class ClientsService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listClients(input?: { includeInactive?: boolean }) {
    return prisma.client.findMany({
      where: input?.includeInactive ? undefined : { status: { not: ClientStatus.INACTIVE } },
      include: {
        _count: {
          select: {
            campaigns: true,
            profiles: true,
            offers: true,
            sendingIdentities: true
          }
        }
      },
      orderBy: [{ createdAt: "desc" }]
    });
  }

  async getClient(clientId: string) {
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      include: {
        _count: {
          select: {
            campaigns: true,
            profiles: true,
            offers: true,
            sendingIdentities: true
          }
        }
      }
    });
    if (!client) {
      throw new NotFoundException("Client not found");
    }
    return client;
  }

  async createClient(dto: CreateClientDto, context: TenantRequestContext) {
    const created = await prisma.client.create({
      data: {
        legalName: dto.legalName,
        displayName: dto.displayName,
        status: dto.status ?? ClientStatus.ONBOARDING,
        industryPlaybookId: dto.industryPlaybookId,
        primaryContactName: dto.primaryContactName,
        primaryContactEmail: dto.primaryContactEmail,
        commercialModelType: dto.commercialModelType,
        estimatedMonthlyContractValue: dto.estimatedMonthlyContractValue
      }
    });

    await this.writeClientEvent(created.id, "client_created", context, {
      status: created.status,
      displayName: created.displayName
    });

    return created;
  }

  async updateClient(clientId: string, dto: Partial<CreateClientDto>, context: TenantRequestContext) {
    const existing = await prisma.client.findUnique({ where: { id: clientId } });
    if (!existing) {
      throw new NotFoundException("Client not found");
    }

    const updated = await prisma.client.update({
      where: { id: clientId },
      data: {
        legalName: dto.legalName,
        displayName: dto.displayName,
        status: dto.status,
        industryPlaybookId: dto.industryPlaybookId,
        primaryContactName: dto.primaryContactName,
        primaryContactEmail: dto.primaryContactEmail,
        commercialModelType: dto.commercialModelType,
        estimatedMonthlyContractValue: dto.estimatedMonthlyContractValue
      }
    });

    await this.writeClientEvent(updated.id, "client_updated", context, {
      status: updated.status,
      displayName: updated.displayName
    });

    return updated;
  }

  async deleteClient(clientId: string, context: TenantRequestContext) {
    const existing = await prisma.client.findUnique({ where: { id: clientId } });
    if (!existing) {
      throw new NotFoundException("Client not found");
    }

    const dependencyImpact = await this.getClientDependencyImpact(clientId);
    await this.writeClientEvent(clientId, "client_delete_attempt_blocked", context, {
      displayName: existing.displayName,
      reason: "delete_endpoint_disabled",
      dependencyImpact
    });

    throw new BadRequestException("Client delete endpoint is intentionally disabled. Use archive/deactivate policy.");
  }

  async archiveClient(clientId: string, context: TenantRequestContext) {
    const existing = await prisma.client.findUnique({ where: { id: clientId } });
    if (!existing) {
      throw new NotFoundException("Client not found");
    }

    if (existing.status === ClientStatus.INACTIVE) {
      return existing;
    }

    const dependencyImpact = await this.getClientDependencyImpact(clientId);
    const updated = await prisma.client.update({
      where: { id: clientId },
      data: { status: ClientStatus.INACTIVE }
    });

    await this.writeClientEvent(clientId, "client_archived", context, {
      previousStatus: existing.status,
      newStatus: updated.status,
      dependencyImpact
    });

    return updated;
  }

  async getClientDependencyImpact(clientId: string) {
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      select: { id: true, displayName: true, status: true }
    });
    if (!client) {
      throw new NotFoundException("Client not found");
    }

    const [
      campaignsTotal,
      campaignsActive,
      profilesTotal,
      identitiesTotal,
      offersTotal,
      accountsTotal,
      contactsTotal,
      threadsTotal,
      handoffsTotal,
      researchRunsTotal
    ] = await Promise.all([
      prisma.campaign.count({ where: { clientId } }),
      prisma.campaign.count({ where: { clientId, status: CampaignStatus.ACTIVE } }),
      prisma.clientProfile.count({ where: { clientId } }),
      prisma.sendingIdentity.count({ where: { clientId } }),
      prisma.offerProfile.count({ where: { clientId } }),
      prisma.account.count({ where: { clientId } }),
      prisma.contact.count({ where: { clientId } }),
      prisma.thread.count({ where: { clientId } }),
      prisma.handoff.count({ where: { clientId } }),
      prisma.researchRun.count({ where: { clientId } })
    ]);

    return {
      client,
      dependencyCounts: {
        campaignsTotal,
        campaignsActive,
        profilesTotal,
        identitiesTotal,
        offersTotal,
        accountsTotal,
        contactsTotal,
        threadsTotal,
        handoffsTotal,
        researchRunsTotal
      },
      guardedDelete: {
        enabled: false,
        reason: "Delete endpoint intentionally disabled by policy",
        blocked: true
      }
    };
  }

  async getClientOnboarding(clientId: string) {
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      include: {
        profiles: {
          where: { activeFlag: true },
          orderBy: [{ updatedAt: "desc" }],
          take: 1
        },
        offers: {
          where: { status: { not: OfferStatus.ARCHIVED } },
          orderBy: [{ updatedAt: "desc" }]
        },
        sendingIdentities: {
          orderBy: [{ updatedAt: "desc" }]
        },
        campaigns: {
          orderBy: [{ updatedAt: "desc" }],
          take: 10,
          select: {
            id: true,
            campaignName: true,
            status: true,
            createdAt: true,
            updatedAt: true
          }
        },
        _count: {
          select: {
            campaigns: true,
            profiles: true,
            sendingIdentities: true,
            offers: true
          }
        }
      }
    });

    if (!client) {
      throw new NotFoundException("Client not found");
    }

    const activeProfile = client.profiles[0] ?? null;
    const launchReadyIdentities = client.sendingIdentities.filter((identity) => this.isLaunchReadyIdentity(identity));
    const [qualificationSignals, recentProfiles, campaignUsageSignals] = await Promise.all([
      this.readQualificationSignals(client.id),
      prisma.clientProfile.findMany({
        where: { clientId: client.id },
        orderBy: [{ updatedAt: "desc" }],
        take: 5,
        select: {
          id: true,
          activeFlag: true,
          updatedAt: true,
          offerSummary: true,
          allowedSendDays: true,
          allowedSendWindowStartLocal: true,
          allowedSendWindowEndLocal: true,
          buyerRoleTargets: true,
          serviceGeographies: true
        }
      }),
      this.readCampaignUsageSignals(client.id)
    ]);
    const steps = this.computeOnboardingSteps({
      client: {
        id: client.id,
        status: client.status,
        legalName: client.legalName,
        displayName: client.displayName,
        primaryContactName: client.primaryContactName,
        primaryContactEmail: client.primaryContactEmail
      },
      activeProfile,
      sendingIdentities: client.sendingIdentities,
      launchReadyIdentities,
      offers: client.offers,
      campaigns: client.campaigns,
      qualificationSignals
    });

    const blockerCount = steps.reduce((count, step) => count + step.blockers.length, 0);
    const completedStepCount = steps.filter((step) => step.status === "COMPLETE").length;
    const totalStepCount = steps.length;
    const overallStatus = this.computeOverallStatus({
      clientStatus: client.status,
      steps,
      completedStepCount,
      totalStepCount
    });

    const primaryNextAction = this.computePrimaryNextAction(steps);
    const recentEvidence = await this.readRecentOnboardingEvidence(client.id, {
      activeProfileId: activeProfile?.id,
      launchReadyIdentityIds: launchReadyIdentities.map((identity) => identity.id)
    });

    const readiness = {
      clientId: client.id,
      overallStatus,
      steps,
      blockerCount,
      completedStepCount,
      totalStepCount,
      updatedAt: new Date().toISOString(),
      primaryNextAction
    };

    const profileSummary = {
      totalProfiles: client._count.profiles,
      activeProfile: activeProfile
        ? {
            id: activeProfile.id,
            updatedAt: activeProfile.updatedAt,
            offerSummary: activeProfile.offerSummary,
            allowedSendDays: activeProfile.allowedSendDays,
            allowedSendWindowStartLocal: activeProfile.allowedSendWindowStartLocal,
            allowedSendWindowEndLocal: activeProfile.allowedSendWindowEndLocal,
            buyerRoleTargetCount: Array.isArray(activeProfile.buyerRoleTargets) ? activeProfile.buyerRoleTargets.length : 0,
            serviceGeographyCount: Array.isArray(activeProfile.serviceGeographies) ? activeProfile.serviceGeographies.length : 0,
            readiness:
              Array.isArray(activeProfile.buyerRoleTargets) &&
              activeProfile.buyerRoleTargets.length > 0 &&
              Array.isArray(activeProfile.serviceGeographies) &&
              activeProfile.serviceGeographies.length > 0
                ? "READY"
                : "INCOMPLETE"
          }
        : null,
      alternateProfileCount: Math.max(client._count.profiles - (activeProfile ? 1 : 0), 0),
      recentProfiles: recentProfiles.map((profile) => ({
        id: profile.id,
        activeFlag: profile.activeFlag,
        updatedAt: profile.updatedAt,
        offerSummary: profile.offerSummary,
        allowedSendDays: profile.allowedSendDays,
        allowedSendWindowStartLocal: profile.allowedSendWindowStartLocal,
        allowedSendWindowEndLocal: profile.allowedSendWindowEndLocal,
        buyerRoleTargetCount: Array.isArray(profile.buyerRoleTargets) ? profile.buyerRoleTargets.length : 0,
        serviceGeographyCount: Array.isArray(profile.serviceGeographies) ? profile.serviceGeographies.length : 0
      }))
    };

    const identitySummary = {
      totalIdentities: client.sendingIdentities.length,
      launchReadyCount: launchReadyIdentities.length,
      warningCount: client.sendingIdentities.filter(
        (identity) => identity.reputationStatus === "WARNING" || identity.reputationStatus === "CRITICAL"
      ).length,
      latestCheckedAt: client.sendingIdentities[0]?.updatedAt ?? null,
      identities: client.sendingIdentities.slice(0, 5).map((identity) => ({
        id: identity.id,
        fromEmail: identity.fromEmail,
        domainName: identity.domainName,
        status: identity.status,
        warmupState: identity.warmupState,
        reputationStatus: identity.reputationStatus,
        launchReady: this.isLaunchReadyIdentity(identity),
        updatedAt: identity.updatedAt
      }))
    };

    const mappingSummary = {
      mappingConfigured: qualificationSignals.recordCount > 0 || qualificationSignals.hasCampaignIcpDefinition,
      latestMappingUpdateAt: qualificationSignals.latestUpdatedAt,
      defaultQualificationPath:
        qualificationSignals.recordCount > 0 ? "QUALIFICATION_QUEUE_ACTIVE" : "NOT_CONFIGURED",
      validationWarningsCount: qualificationSignals.reviewRequiredCount,
      blockerHint:
        qualificationSignals.recordCount > 0 || qualificationSignals.hasCampaignIcpDefinition
          ? null
          : "Configure qualification/import mapping before campaign ingestion"
    };

    const campaignUsage = {
      totalCampaigns: client._count.campaigns,
      activeCampaignCount: campaignUsageSignals.activeCampaignCount,
      draftCampaignCount: campaignUsageSignals.draftCampaignCount,
      mostRecentCampaign: client.campaigns[0] ?? null,
      lastActivityAt: campaignUsageSignals.lastActivityAt,
      canCreateCampaign:
        Boolean(activeProfile?.id) && launchReadyIdentities.length > 0 && client.offers.length > 0 && client.status !== ClientStatus.INACTIVE
    };

    return {
      client: {
        id: client.id,
        legalName: client.legalName,
        displayName: client.displayName,
        status: client.status,
        primaryContactName: client.primaryContactName,
        primaryContactEmail: client.primaryContactEmail,
        createdAt: client.createdAt,
        updatedAt: client.updatedAt
      },
      activeProfile,
      currentOffers: client.offers,
      sendingIdentities: client.sendingIdentities,
      campaignSummary: {
        totalCampaigns: client._count.campaigns,
        latestCampaigns: client.campaigns,
        activeCampaignCount: campaignUsageSignals.activeCampaignCount,
        draftCampaignCount: campaignUsageSignals.draftCampaignCount,
        lastActivityAt: campaignUsageSignals.lastActivityAt
      },
      qualificationSummary: qualificationSignals,
      dependencySummaries: {
        profile: profileSummary,
        identities: identitySummary,
        mapping: mappingSummary,
        campaignUsage
      },
      readiness,
      actionHints: steps.map((step) => ({
        stepKey: step.key,
        nextActions: step.nextActions
      })),
      recentEvidence
    };
  }

  async refreshClientOnboarding(clientId: string, context: TenantRequestContext) {
    const snapshot = await this.getClientOnboarding(clientId);
    await this.writeClientEvent(clientId, "onboarding_refreshed", context, {
      overallStatus: (snapshot.readiness as Record<string, unknown>)?.overallStatus,
      blockerCount: (snapshot.readiness as Record<string, unknown>)?.blockerCount,
      completedStepCount: (snapshot.readiness as Record<string, unknown>)?.completedStepCount
    });
    return snapshot;
  }

  private computeOnboardingSteps(input: {
    client: {
      id: string;
      status: ClientStatus;
      legalName: string;
      displayName: string;
      primaryContactName: string;
      primaryContactEmail: string;
    };
    activeProfile: { id: string; buyerRoleTargets: unknown; serviceGeographies: unknown; activeFlag: boolean } | null;
    sendingIdentities: Array<{ id: string }>;
    launchReadyIdentities: Array<{ id: string }>;
    offers: Array<{ id: string }>;
    campaigns: Array<{ id: string }>;
    qualificationSignals: { recordCount: number; hasCampaignIcpDefinition: boolean };
  }): OnboardingStep[] {
    const steps: OnboardingStep[] = [];

    const clientRecordBlockers: string[] = [];
    if (!input.client.legalName || !input.client.displayName) {
      clientRecordBlockers.push("Client legal and display names are required");
    }
    if (!input.client.primaryContactName || !input.client.primaryContactEmail) {
      clientRecordBlockers.push("Primary contact name and email are required");
    }
    if (input.client.status === ClientStatus.INACTIVE) {
      clientRecordBlockers.push("Client status is INACTIVE");
    }

    steps.push({
      key: "CLIENT_RECORD",
      status: this.toStepStatus({
        blockers: clientRecordBlockers,
        complete: clientRecordBlockers.length === 0,
        started: true
      }),
      label: "Client record",
      blockers: clientRecordBlockers,
      nextActions: clientRecordBlockers.length ? ["Edit client metadata", "Set client status to ONBOARDING or ACTIVE"] : ["Review client metadata"],
      supportingEntityIds: [input.client.id]
    });

    const profileBlockers: string[] = [];
    const hasActiveProfile = Boolean(input.activeProfile?.id && input.activeProfile.activeFlag);
    if (!hasActiveProfile) {
      profileBlockers.push("No active client profile is linked");
    }
    if (hasActiveProfile) {
      const hasBuyerRoles = Array.isArray(input.activeProfile?.buyerRoleTargets) && input.activeProfile.buyerRoleTargets.length > 0;
      const hasGeographies = Array.isArray(input.activeProfile?.serviceGeographies) && input.activeProfile.serviceGeographies.length > 0;
      if (!hasBuyerRoles) profileBlockers.push("Active client profile must include buyer role targets");
      if (!hasGeographies) profileBlockers.push("Active client profile should include service geographies");
    }
    steps.push({
      key: "CLIENT_PROFILE",
      status: this.toStepStatus({ blockers: profileBlockers, complete: hasActiveProfile && profileBlockers.length === 0, started: hasActiveProfile }),
      label: "Client profile",
      blockers: profileBlockers,
      nextActions: hasActiveProfile ? ["Edit active client profile", "Activate correct profile"] : ["Create client profile", "Activate client profile"],
      supportingEntityIds: input.activeProfile?.id ? [input.activeProfile.id] : undefined
    });

    const identityBlockers: string[] = [];
    if (input.sendingIdentities.length === 0) {
      identityBlockers.push("No sending identities linked to this client");
    } else if (input.launchReadyIdentities.length === 0) {
      identityBlockers.push("No launch-ready sending identity available");
    }
    steps.push({
      key: "SENDING_IDENTITY",
      status: this.toStepStatus({
        blockers: identityBlockers,
        complete: input.launchReadyIdentities.length > 0,
        started: input.sendingIdentities.length > 0
      }),
      label: "Sending identity linkage",
      blockers: identityBlockers,
      nextActions:
        input.sendingIdentities.length > 0
          ? ["Review sending identity readiness", "Activate or warm identities"]
          : ["Link sending identity", "Navigate to sending identity setup"],
      supportingEntityIds: input.sendingIdentities.map((item) => item.id)
    });

    const qualificationBlockers: string[] = [];
    const qualificationStarted = input.qualificationSignals.recordCount > 0 || input.qualificationSignals.hasCampaignIcpDefinition;
    if (!qualificationStarted && input.campaigns.length > 0) {
      qualificationBlockers.push("Campaigns exist but qualification mapping signals are missing");
    }
    if (!qualificationStarted && input.campaigns.length === 0) {
      qualificationBlockers.push("Qualification/import mapping is not configured yet");
    }
    steps.push({
      key: "QUALIFICATION_MAPPING",
      status: this.toStepStatus({
        blockers: qualificationStarted ? [] : qualificationBlockers,
        complete: qualificationStarted,
        started: qualificationStarted
      }),
      label: "Qualification / import mapping",
      blockers: qualificationStarted ? [] : qualificationBlockers,
      nextActions: qualificationStarted
        ? ["Review qualification queue defaults", "Inspect qualification warnings"]
        : ["Configure qualification mapping", "Create baseline qualification evaluation"],
      supportingEntityIds: []
    });

    const campaignDependencyBlockers: string[] = [];
    const hasOffer = input.offers.length > 0;
    const hasProfile = hasActiveProfile;
    const hasLaunchReadyIdentity = input.launchReadyIdentities.length > 0;
    if (!hasOffer) campaignDependencyBlockers.push("No active offers available");
    if (!hasProfile) campaignDependencyBlockers.push("No active client profile available");
    if (!hasLaunchReadyIdentity) campaignDependencyBlockers.push("No launch-ready sending identity for campaign activation");

    const campaignDependencyStarted = input.campaigns.length > 0 || hasOffer || hasProfile || input.sendingIdentities.length > 0;
    steps.push({
      key: "CAMPAIGN_DEPENDENCY",
      status: this.toStepStatus({
        blockers: campaignDependencyBlockers,
        complete: campaignDependencyBlockers.length === 0,
        started: campaignDependencyStarted
      }),
      label: "Campaign dependency readiness",
      blockers: campaignDependencyBlockers,
      nextActions:
        campaignDependencyBlockers.length > 0
          ? ["Open campaigns", "Open offers", "Open sending identities"]
          : ["Proceed to campaign assembly"],
      supportingEntityIds: [
        ...input.campaigns.map((item) => item.id),
        ...input.offers.map((item) => item.id),
        ...input.launchReadyIdentities.map((item) => item.id)
      ]
    });

    return steps;
  }

  private computeOverallStatus(input: {
    clientStatus: ClientStatus;
    steps: OnboardingStep[];
    completedStepCount: number;
    totalStepCount: number;
  }): OnboardingOverallStatus {
    if (input.steps.some((step) => step.status === "BLOCKED")) {
      return "BLOCKED";
    }
    if (input.completedStepCount === 0) {
      return "NOT_STARTED";
    }
    if (input.completedStepCount < input.totalStepCount) {
      return "IN_PROGRESS";
    }
    if (input.clientStatus === ClientStatus.ACTIVE) {
      return "LIVE";
    }
    return "READY";
  }

  private toStepStatus(input: { blockers: string[]; complete: boolean; started: boolean }): OnboardingStepStatus {
    if (input.blockers.length > 0 && input.started) return "BLOCKED";
    if (input.complete) return "COMPLETE";
    if (input.started) return "IN_PROGRESS";
    return "NOT_STARTED";
  }

  private computePrimaryNextAction(steps: OnboardingStep[]): string {
    const firstBlocked = steps.find((step) => step.status === "BLOCKED");
    if (firstBlocked) {
      return firstBlocked.nextActions[0] ?? "Resolve onboarding blocker";
    }
    const firstIncomplete = steps.find((step) => step.status !== "COMPLETE");
    if (firstIncomplete) {
      return firstIncomplete.nextActions[0] ?? "Continue onboarding";
    }
    return "Onboarding complete";
  }

  private async readQualificationSignals(clientId: string): Promise<{
    recordCount: number;
    hasCampaignIcpDefinition: boolean;
    reviewRequiredCount: number;
    latestUpdatedAt: string | null;
  }> {
    const [recordCount, campaigns, reviewRequiredCount, latestRecord] = await Promise.all([
      prisma.leadQualificationRecord.count({
        where: {
          campaign: { clientId }
        }
      }),
      prisma.campaign.findMany({
        where: {
          clientId
        },
        select: {
          icpDefinition: true
        }
      }),
      prisma.leadQualificationRecord.count({
        where: {
          campaign: { clientId },
          qualificationResult: QualificationResult.REVIEW_REQUIRED
        }
      }),
      prisma.leadQualificationRecord.aggregate({
        where: {
          campaign: { clientId }
        },
        _max: {
          updatedAt: true
        }
      })
    ]);

    const campaignIcpCount = campaigns.filter((campaign) => campaign.icpDefinition !== null).length;

    return {
      recordCount,
      hasCampaignIcpDefinition: campaignIcpCount > 0,
      reviewRequiredCount,
      latestUpdatedAt: latestRecord._max.updatedAt?.toISOString() ?? null
    };
  }

  private async readCampaignUsageSignals(clientId: string): Promise<{
    activeCampaignCount: number;
    draftCampaignCount: number;
    lastActivityAt: string | null;
  }> {
    const [statusCounts, latestCampaign] = await Promise.all([
      prisma.campaign.groupBy({
        by: ["status"],
        where: { clientId },
        _count: { _all: true }
      }),
      prisma.campaign.findFirst({
        where: { clientId },
        orderBy: [{ updatedAt: "desc" }],
        select: { updatedAt: true }
      })
    ]);

    const activeCampaignCount =
      statusCounts.find((row) => row.status === CampaignStatus.ACTIVE)?._count._all ?? 0;
    const draftCampaignCount =
      statusCounts.find((row) => row.status === CampaignStatus.DRAFT)?._count._all ?? 0;

    return {
      activeCampaignCount,
      draftCampaignCount,
      lastActivityAt: latestCampaign?.updatedAt?.toISOString() ?? null
    };
  }

  private async readRecentOnboardingEvidence(
    clientId: string,
    input: { activeProfileId?: string; launchReadyIdentityIds: string[] }
  ) {
    const relatedEntityClauses: Array<{ entityType: string; entityId: string }> = [];
    if (input.activeProfileId) {
      relatedEntityClauses.push({ entityType: "client_profile", entityId: input.activeProfileId });
    }
    for (const identityId of input.launchReadyIdentityIds.slice(0, 5)) {
      relatedEntityClauses.push({ entityType: "sending_identity", entityId: identityId });
    }

    const where: Prisma.EventLedgerEntryWhereInput = {
      OR: [{ entityType: "client", entityId: clientId }, ...relatedEntityClauses]
    };

    return prisma.eventLedgerEntry.findMany({
      where,
      orderBy: [{ timestamp: "desc" }, { createdAt: "desc" }],
      take: 20,
      select: {
        id: true,
        entityType: true,
        entityId: true,
        eventType: true,
        eventSource: true,
        timestamp: true
      }
    });
  }

  private isLaunchReadyIdentity(identity: {
    status: string;
    spfStatus: boolean;
    dkimStatus: boolean;
    dmarcStatus: boolean;
    warmupState: string;
    reputationStatus: string;
  }): boolean {
    const lifecycleReady =
      identity.status === "AUTHENTICATED" || identity.status === "WARMING" || identity.status === "ACTIVE";
    const authReady = identity.spfStatus && identity.dkimStatus && identity.dmarcStatus;
    const warmupReady = identity.warmupState === "WARMING" || identity.warmupState === "WARMED";
    const reputationReady = identity.reputationStatus !== "CRITICAL";
    return lifecycleReady && authReady && warmupReady && reputationReady;
  }

  private async writeClientEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "client",
      entityId,
      eventType: moduleScope("clients", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }
}
