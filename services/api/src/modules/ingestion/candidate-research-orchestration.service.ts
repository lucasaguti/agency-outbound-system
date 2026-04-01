import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { prisma, type Prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreateResearchDiscoveryRunDto } from "./dto/create-research-discovery-run.dto";
import { CreateSeedGuidedResearchRunDto } from "./dto/create-seed-guided-research-run.dto";
import { CreateSeedResearchProfileDto } from "./dto/create-seed-research-profile.dto";
import { ListResearchRunsDto } from "./dto/list-research-runs.dto";
import { ListSeedResearchProfilesDto } from "./dto/list-seed-research-profiles.dto";

@Injectable()
export class CandidateResearchOrchestrationService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async createSeedProfile(dto: CreateSeedResearchProfileDto, context: TenantRequestContext) {
    await this.assertCampaignContext(dto.clientId, dto.campaignId);

    const profile = await prisma.seedResearchProfile.create({
      data: {
        clientId: dto.clientId,
        campaignId: dto.campaignId,
        status: "RESEARCH_PENDING",
        requestedBy: this.resolveRequestedBy(context),
        sourceLabel: dto.sourceLabel,
        sourceRef: dto.sourceRef,
        seedPayload: this.toJsonInput(dto.seedPayload),
        normalizedSeed: this.toJsonInput(dto.normalizedSeed),
        notes: dto.notes
      }
    });

    await this.writeResearchEvent(profile.id, "seed_profile_created", context, {
      clientId: profile.clientId,
      campaignId: profile.campaignId,
      status: profile.status,
      sourceLabel: profile.sourceLabel,
      sourceRef: profile.sourceRef
    });

    return profile;
  }

  async createDiscoveryRun(dto: CreateResearchDiscoveryRunDto, context: TenantRequestContext) {
    await this.assertCampaignContext(dto.clientId, dto.campaignId);

    const run = await prisma.researchRun.create({
      data: {
        clientId: dto.clientId,
        campaignId: dto.campaignId,
        laneType: "DISCOVERY",
        status: "RUNNING",
        requestedBy: this.resolveRequestedBy(context),
        querySpec: this.toJsonInput(dto.querySpec),
        startedAt: new Date()
      }
    });

    await this.writeResearchEvent(run.id, "research_run_enqueued", context, {
      laneType: "DISCOVERY",
      status: run.status
    });
    await this.writeResearchEvent(run.id, "research_run_started", context, {
      laneType: "DISCOVERY",
      status: run.status
    });

    const accountHypotheses = await this.persistAccountHypotheses(run.id, dto.clientId, dto.campaignId, dto.accountHypotheses);
    const accountRefByKey = new Map(accountHypotheses.map((item) => [item.hypothesisKey ?? item.id, item.id]));

    await this.persistContactHypotheses(
      run.id,
      dto.clientId,
      dto.campaignId,
      dto.contactHypotheses,
      (ref) => (ref ? accountRefByKey.get(ref) : undefined)
    );
    await this.persistGeographyAssessments(run.id, dto.clientId, dto.campaignId, dto.geographyAssessments);

    const completed = await prisma.researchRun.update({
      where: { id: run.id },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        countersSummary: this.toJsonInput({
          accountHypotheses: accountHypotheses.length,
          contactHypotheses: dto.contactHypotheses?.length ?? 0,
          geographyAssessments: dto.geographyAssessments?.length ?? 0
        })
      },
      include: {
        accountHypotheses: true,
        contactHypotheses: true,
        geographyAssessments: true
      }
    });

    await this.writeResearchEvent(run.id, "research_run_completed", context, {
      laneType: "DISCOVERY",
      status: completed.status
    });

    return completed;
  }

  async createSeedRun(dto: CreateSeedGuidedResearchRunDto, context: TenantRequestContext) {
    await this.assertCampaignContext(dto.clientId, dto.campaignId);

    const seedProfile = await prisma.seedResearchProfile.findUnique({
      where: { id: dto.seedResearchProfileId }
    });
    if (!seedProfile || seedProfile.clientId !== dto.clientId) {
      throw new NotFoundException("Seed research profile not found");
    }
    if (dto.campaignId && seedProfile.campaignId && seedProfile.campaignId !== dto.campaignId) {
      throw new BadRequestException("seed profile/campaign mismatch");
    }

    const resolvedCampaignId = dto.campaignId ?? seedProfile.campaignId ?? undefined;

    await prisma.seedResearchProfile.update({
      where: { id: seedProfile.id },
      data: { status: "RESEARCH_ENQUEUED" }
    });

    await this.writeResearchEvent(seedProfile.id, "seed_profile_research_enqueued", context, {
      seedResearchProfileId: seedProfile.id
    });

    const run = await prisma.researchRun.create({
      data: {
        clientId: dto.clientId,
        campaignId: resolvedCampaignId,
        seedResearchProfileId: seedProfile.id,
        laneType: "SEED_GUIDED",
        status: "RUNNING",
        requestedBy: this.resolveRequestedBy(context),
        querySpec: this.toJsonInput(dto.querySpec),
        startedAt: new Date()
      }
    });

    await this.writeResearchEvent(run.id, "research_run_started", context, {
      laneType: "SEED_GUIDED",
      status: run.status,
      seedResearchProfileId: seedProfile.id
    });

    const accountHypotheses = await this.persistAccountHypotheses(
      run.id,
      dto.clientId,
      resolvedCampaignId,
      dto.accountHypotheses
    );
    const accountRefByKey = new Map(accountHypotheses.map((item) => [item.hypothesisKey ?? item.id, item.id]));

    await this.persistContactHypotheses(
      run.id,
      dto.clientId,
      resolvedCampaignId,
      dto.contactHypotheses,
      (ref) => (ref ? accountRefByKey.get(ref) : undefined)
    );
    await this.persistGeographyAssessments(
      run.id,
      dto.clientId,
      resolvedCampaignId,
      dto.geographyAssessments
    );

    await prisma.seedResearchProfile.update({
      where: { id: seedProfile.id },
      data: { status: "RESEARCH_COMPLETED" }
    });

    const completed = await prisma.researchRun.update({
      where: { id: run.id },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        countersSummary: this.toJsonInput({
          accountHypotheses: accountHypotheses.length,
          contactHypotheses: dto.contactHypotheses?.length ?? 0,
          geographyAssessments: dto.geographyAssessments?.length ?? 0
        })
      },
      include: {
        seedResearchProfile: true,
        accountHypotheses: true,
        contactHypotheses: true,
        geographyAssessments: true
      }
    });

    await this.writeResearchEvent(run.id, "research_run_completed", context, {
      laneType: "SEED_GUIDED",
      status: completed.status,
      seedResearchProfileId: seedProfile.id
    });

    return completed;
  }

  async listRuns(input: ListResearchRunsDto) {
    const limit = typeof input.limit === "number" ? Math.min(Math.max(input.limit, 1), 200) : 100;

    return prisma.researchRun.findMany({
      where: {
        ...(input.clientId ? { clientId: input.clientId } : {}),
        ...(input.campaignId ? { campaignId: input.campaignId } : {}),
        ...(input.seedResearchProfileId ? { seedResearchProfileId: input.seedResearchProfileId } : {}),
        ...(input.laneType ? { laneType: input.laneType } : {}),
        ...(input.status ? { status: input.status } : {}),
        ...(input.startedAfter || input.startedBefore
          ? {
              createdAt: {
                ...(input.startedAfter ? { gte: new Date(input.startedAfter) } : {}),
                ...(input.startedBefore ? { lte: new Date(input.startedBefore) } : {})
              }
            }
          : {})
      },
      include: {
        seedResearchProfile: true,
        _count: {
          select: {
            accountHypotheses: true,
            contactHypotheses: true,
            geographyAssessments: true
          }
        }
      },
      orderBy: [{ createdAt: "desc" }],
      take: limit
    });
  }

  async getRun(runId: string) {
    const run = await prisma.researchRun.findUnique({
      where: { id: runId },
      include: {
        seedResearchProfile: true,
        accountHypotheses: { orderBy: [{ createdAt: "asc" }] },
        contactHypotheses: { orderBy: [{ createdAt: "asc" }] },
        geographyAssessments: { orderBy: [{ createdAt: "asc" }] }
      }
    });
    if (!run) {
      throw new NotFoundException("Research run not found");
    }
    return run;
  }

  async listSeedProfiles(input: ListSeedResearchProfilesDto) {
    const limit = typeof input.limit === "number" ? Math.min(Math.max(input.limit, 1), 200) : 100;

    return prisma.seedResearchProfile.findMany({
      where: {
        ...(input.clientId ? { clientId: input.clientId } : {}),
        ...(input.campaignId ? { campaignId: input.campaignId } : {}),
        ...(input.status ? { status: input.status } : {}),
        ...(input.createdAfter || input.createdBefore
          ? {
              createdAt: {
                ...(input.createdAfter ? { gte: new Date(input.createdAfter) } : {}),
                ...(input.createdBefore ? { lte: new Date(input.createdBefore) } : {})
              }
            }
          : {})
      },
      include: {
        _count: {
          select: {
            researchRuns: true
          }
        }
      },
      orderBy: [{ createdAt: "desc" }],
      take: limit
    });
  }

  async getSeedProfile(profileId: string) {
    const profile = await prisma.seedResearchProfile.findUnique({
      where: { id: profileId },
      include: {
        researchRuns: {
          include: {
            _count: {
              select: {
                accountHypotheses: true,
                contactHypotheses: true
              }
            }
          },
          orderBy: [{ createdAt: "desc" }]
        }
      }
    });
    if (!profile) {
      throw new NotFoundException("Seed research profile not found");
    }
    return profile;
  }

  private async persistAccountHypotheses(
    runId: string,
    clientId: string,
    campaignId: string | undefined,
    hypotheses: CreateResearchDiscoveryRunDto["accountHypotheses"] | CreateSeedGuidedResearchRunDto["accountHypotheses"]
  ) {
    const created = [] as Array<{ id: string; hypothesisKey: string | null }>;
    for (let index = 0; index < (hypotheses?.length ?? 0); index += 1) {
      const hypothesis = hypotheses![index]!;
      const row = await prisma.accountHypothesis.create({
        data: {
          researchRunId: runId,
          clientId,
          campaignId,
          status: "HYPOTHESIS_CREATED",
          hypothesisKey: `account-${index + 1}`,
          accountName: hypothesis.accountName,
          websiteOrDomain: hypothesis.websiteOrDomain,
          geography: hypothesis.geography,
          accountType: hypothesis.accountType,
          industrySegment: hypothesis.industrySegment,
          confidence: hypothesis.confidence,
          evidenceBundle: this.toJsonInput(hypothesis.evidenceBundle)
        }
      });
      created.push({ id: row.id, hypothesisKey: row.hypothesisKey ?? null });
    }
    return created;
  }

  private async persistContactHypotheses(
    runId: string,
    clientId: string,
    campaignId: string | undefined,
    hypotheses: CreateResearchDiscoveryRunDto["contactHypotheses"] | CreateSeedGuidedResearchRunDto["contactHypotheses"],
    resolveAccountHypothesisId: (ref: string | undefined) => string | undefined
  ) {
    for (let index = 0; index < (hypotheses?.length ?? 0); index += 1) {
      const hypothesis = hypotheses![index]!;
      await prisma.contactHypothesis.create({
        data: {
          researchRunId: runId,
          clientId,
          campaignId,
          accountHypothesisId: resolveAccountHypothesisId(hypothesis.accountHypothesisRef),
          status: "HYPOTHESIS_CREATED",
          hypothesisKey: `contact-${index + 1}`,
          firstName: hypothesis.firstName,
          lastName: hypothesis.lastName,
          title: hypothesis.title,
          email: hypothesis.email,
          phone: hypothesis.phone,
          location: hypothesis.location,
          confidence: hypothesis.confidence,
          evidenceBundle: this.toJsonInput(hypothesis.evidenceBundle)
        }
      });
    }
  }

  private async persistGeographyAssessments(
    runId: string,
    clientId: string,
    campaignId: string | undefined,
    assessments: CreateResearchDiscoveryRunDto["geographyAssessments"] | CreateSeedGuidedResearchRunDto["geographyAssessments"]
  ) {
    for (const assessment of assessments ?? []) {
      const geographyInput = assessment.geographyInput?.trim() ?? "";
      await prisma.geographyAssessment.create({
        data: {
          researchRunId: runId,
          clientId,
          campaignId,
          targetType: assessment.targetType,
          targetRef: assessment.targetRef,
          geographyInput: assessment.geographyInput,
          status: geographyInput.length > 0 ? "IN_SCOPE" : "NEEDS_REVIEW",
          rationale: assessment.rationale,
          evidenceBundle: this.toJsonInput(assessment.evidenceBundle)
        }
      });
    }
  }

  private async assertCampaignContext(clientId: string, campaignId: string | undefined) {
    const client = await prisma.client.findUnique({ where: { id: clientId } });
    if (!client) {
      throw new NotFoundException("Client not found");
    }

    if (!campaignId) {
      return;
    }

    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }
    if (campaign.clientId !== clientId) {
      throw new BadRequestException("campaign/client mismatch");
    }
  }

  private resolveRequestedBy(context: TenantRequestContext) {
    return context.principalId ?? context.operatorUserId ?? "system";
  }

  private async writeResearchEvent(
    entityId: string,
    eventName:
      | "seed_profile_created"
      | "seed_profile_research_enqueued"
      | "research_run_enqueued"
      | "research_run_started"
      | "research_run_completed",
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "research_run",
      entityId,
      eventType: moduleScope("ingestion", eventName),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        context,
        payload
      }
    });
  }

  private toJsonInput(value: Record<string, unknown> | undefined): Prisma.InputJsonValue | undefined {
    if (!value) {
      return undefined;
    }
    return value as Prisma.InputJsonValue;
  }
}

