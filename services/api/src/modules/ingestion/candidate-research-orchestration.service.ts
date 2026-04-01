import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import { JOB_NAMES, type CandidateResearchJobData } from "@repo/contracts";
import { prisma, type Prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { enqueueCandidateResearchJob } from "../../common/queues/candidate-research.queue";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreateResearchDiscoveryRunDto } from "./dto/create-research-discovery-run.dto";
import { CreateSeedGuidedResearchRunDto } from "./dto/create-seed-guided-research-run.dto";
import { CreateSeedResearchProfileDto } from "./dto/create-seed-research-profile.dto";
import { ListResearchRunsDto } from "./dto/list-research-runs.dto";
import { ListSeedResearchProfilesDto } from "./dto/list-seed-research-profiles.dto";

@Injectable()
export class CandidateResearchOrchestrationService {
  private readonly env = loadAppEnv();

  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async createSeedProfile(dto: CreateSeedResearchProfileDto, context: TenantRequestContext) {
    await this.assertCampaignContext(dto.clientId, dto.campaignId);

    const profile = await prisma.seedResearchProfile.create({
      data: {
        clientId: dto.clientId,
        campaignId: dto.campaignId,
        status: "RESEARCH_PENDING",
        sourceType: dto.sourceType ?? "MOCK",
        requestedBy: this.resolveRequestedBy(context),
        sourceLabel: dto.sourceLabel,
        sourceRef: dto.sourceRef,
        seedPayload: this.toJsonInput(dto.seedPayload),
        normalizedSeed: this.toJsonInput(dto.normalizedSeed),
        usageRestrictionClass: dto.usageRestrictionClass,
        autoLaunchResearch: dto.autoLaunchResearch ?? false,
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

    if (profile.autoLaunchResearch) {
      await this.createSeedRun(
        {
          clientId: profile.clientId,
          campaignId: profile.campaignId ?? undefined,
          seedResearchProfileId: profile.id,
          promptVersion: dto.promptVersion,
          toolPolicyVersion: dto.toolPolicyVersion
        },
        context
      );
    }

    return profile;
  }

  async createSeedProfilesBulk(input: { items: CreateSeedResearchProfileDto[] }, context: TenantRequestContext) {
    const created = [] as Array<Record<string, unknown>>;
    for (const item of input.items) {
      created.push((await this.createSeedProfile(item, context)) as unknown as Record<string, unknown>);
    }
    return {
      createdCount: created.length,
      created
    };
  }

  async createDiscoveryRun(dto: CreateResearchDiscoveryRunDto, context: TenantRequestContext) {
    await this.assertCampaignContext(dto.clientId, dto.campaignId);

    const anchor = {
      businessName: dto.businessName,
      websiteUrl: dto.websiteUrl,
      domain: dto.domain,
      personName: dto.personName,
      personProfileUrl: dto.personProfileUrl,
      city: dto.city,
      county: dto.county,
      state: dto.state,
      industryHint: dto.industryHint
    };
    const hasAnchor = Object.values(anchor).some((value) => typeof value === "string" && value.trim().length > 0);
    if (!hasAnchor) {
      throw new BadRequestException("discovery anchors required");
    }

    const fingerprint = this.computeFingerprint({
      campaignId: dto.campaignId,
      mode: "DISCOVERY",
      promptVersion: dto.promptVersion,
      toolPolicyVersion: dto.toolPolicyVersion,
      seedResearchProfileId: undefined,
      discoveryAnchor: anchor
    });

    const existing = await this.findInFlightByFingerprint(fingerprint);
    if (existing && !dto.forceRerun) {
      await this.writeResearchEvent(existing.id as string, "research_run_reused", context, {
        laneType: "DISCOVERY",
        fingerprint
      });
      return existing;
    }

    const run = await prisma.researchRun.create({
      data: {
        clientId: dto.clientId,
        campaignId: dto.campaignId,
        laneType: "DISCOVERY",
        status: "QUEUED",
        idempotencyFingerprint: fingerprint,
        rerunKind: dto.rerunKind,
        rerunReason: dto.rerunReason,
        forceRerun: dto.forceRerun ?? false,
        inFlightGroupKey: fingerprint,
        requestedBy: this.resolveRequestedBy(context),
        promptVersion: dto.promptVersion,
        toolPolicyVersion: dto.toolPolicyVersion,
        requestId: context.requestId,
        querySpec: this.toJsonInput({
          ...(dto.querySpec ?? {}),
          anchors: anchor,
          accountHypotheses: dto.accountHypotheses,
          contactHypotheses: dto.contactHypotheses,
          geographyAssessments: dto.geographyAssessments
        })
      }
    });

    const jobData = this.buildJobData(run, context);
    await enqueueCandidateResearchJob(JOB_NAMES.RUN_DISCOVERY_RESEARCH, jobData, {
      jobId: `research:${run.id}:discovery`
    });

    await this.writeResearchEvent(run.id, "research_run_enqueued", context, {
      laneType: "DISCOVERY",
      status: run.status,
      jobName: JOB_NAMES.RUN_DISCOVERY_RESEARCH,
      fingerprint,
      correlationId: jobData.correlationId
    });

    return this.getRun(run.id);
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
    const fingerprint = this.computeFingerprint({
      campaignId: resolvedCampaignId,
      mode: "SEED_GUIDED",
      promptVersion: dto.promptVersion,
      toolPolicyVersion: dto.toolPolicyVersion,
      seedResearchProfileId: seedProfile.id
    });

    const existing = await this.findInFlightByFingerprint(fingerprint);
    if (existing && !dto.forceRerun) {
      await this.writeResearchEvent(existing.id as string, "research_run_reused", context, {
        laneType: "SEED_GUIDED",
        fingerprint,
        seedResearchProfileId: seedProfile.id
      });
      return existing;
    }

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
        status: "QUEUED",
        idempotencyFingerprint: fingerprint,
        rerunKind: dto.rerunKind,
        rerunReason: dto.rerunReason,
        forceRerun: dto.forceRerun ?? false,
        inFlightGroupKey: fingerprint,
        requestedBy: this.resolveRequestedBy(context),
        promptVersion: dto.promptVersion,
        toolPolicyVersion: dto.toolPolicyVersion,
        requestId: context.requestId,
        querySpec: this.toJsonInput({
          ...(dto.querySpec ?? {}),
          accountHypotheses: dto.accountHypotheses,
          contactHypotheses: dto.contactHypotheses,
          geographyAssessments: dto.geographyAssessments
        })
      }
    });

    const jobData = this.buildJobData(run, context);
    await enqueueCandidateResearchJob(JOB_NAMES.RUN_SEED_GUIDED_RESEARCH, jobData, {
      jobId: `research:${run.id}:seed-guided`
    });

    await this.writeResearchEvent(run.id, "research_run_enqueued", context, {
      laneType: "SEED_GUIDED",
      status: run.status,
      seedResearchProfileId: seedProfile.id,
      jobName: JOB_NAMES.RUN_SEED_GUIDED_RESEARCH,
      fingerprint,
      correlationId: jobData.correlationId
    });

    return this.getRun(run.id);
  }

  async createSeedRunFromProfile(profileId: string, input: Omit<CreateSeedGuidedResearchRunDto, "seedResearchProfileId">, context: TenantRequestContext) {
    return this.createSeedRun(
      {
        ...input,
        seedResearchProfileId: profileId
      },
      context
    );
  }

  async rerun(runId: string, input: { rerunReason: string; rerunKind?: string; forceRerun?: boolean }, context: TenantRequestContext) {
    const existing = await prisma.researchRun.findUnique({ where: { id: runId } });
    if (!existing) {
      throw new NotFoundException("Research run not found");
    }

    if (!input.rerunReason || input.rerunReason.trim().length < 3) {
      throw new BadRequestException("rerunReason is required");
    }

    if (existing.laneType === "DISCOVERY") {
      return this.createDiscoveryRun(
        {
          clientId: existing.clientId,
          campaignId: existing.campaignId ?? undefined,
          rerunReason: input.rerunReason,
          rerunKind: input.rerunKind ?? "operator_forced_rerun",
          forceRerun: input.forceRerun ?? true,
          querySpec: this.readObject(existing.querySpec)
        },
        context
      );
    }

    return this.createSeedRun(
      {
        clientId: existing.clientId,
        campaignId: existing.campaignId ?? undefined,
        seedResearchProfileId: existing.seedResearchProfileId ?? (() => {
          throw new BadRequestException("seed_guided_rerun_requires_seed_profile");
        })(),
        rerunReason: input.rerunReason,
        rerunKind: input.rerunKind ?? "operator_forced_rerun",
        forceRerun: input.forceRerun ?? true,
        querySpec: this.readObject(existing.querySpec)
      },
      context
    );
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

  async getRunEvidence(runId: string) {
    const run = await this.getRun(runId);
    return {
      runId,
      laneType: run.laneType,
      evidenceSummary: run.evidenceSummary,
      querySpec: run.querySpec,
      provider: run.provider,
      modelName: run.modelName,
      requestId: run.requestId,
      workerJobId: run.workerJobId,
      promptVersion: run.promptVersion,
      toolPolicyVersion: run.toolPolicyVersion,
      durationMs: run.durationMs,
      attemptCount: run.attemptCount,
      lastError: run.lastError,
      reviewRecommendation: run.reviewRecommendation
    };
  }

  async getRunHypotheses(runId: string) {
    const run = await this.getRun(runId);
    return {
      runId,
      laneType: run.laneType,
      accountHypotheses: run.accountHypotheses,
      contactHypotheses: run.contactHypotheses
    };
  }

  async getRunGeography(runId: string) {
    const run = await this.getRun(runId);
    return {
      runId,
      laneType: run.laneType,
      geographyAssessments: run.geographyAssessments
    };
  }

  async processRun(runId: string, executionToken?: string) {
    if (!executionToken || executionToken !== this.env.LLM_EXECUTION_INTERNAL_TOKEN) {
      throw new UnauthorizedException("invalid_candidate_research_token");
    }

    const run = await prisma.researchRun.findUnique({
      where: { id: runId },
      include: {
        seedResearchProfile: true
      }
    });
    if (!run) {
      throw new NotFoundException("Research run not found");
    }
    if (run.status === "COMPLETED") {
      return run;
    }

    const startedAt = new Date();
    const jobId = `worker-${run.id}-${startedAt.getTime()}`;

    await prisma.researchRun.update({
      where: { id: run.id },
      data: {
        status: "RUNNING",
        startedAt,
        workerJobId: jobId,
        attemptCount: (run.attemptCount ?? 0) + 1,
        provider: run.provider ?? "openai",
        modelName: run.modelName ?? "mock-research-model",
        requestId: run.requestId ?? `req-${run.id}`
      }
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "research_run",
      entityId: run.id,
      eventType: moduleScope("ingestion", "research_run_started"),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        workerJobId: jobId,
        laneType: run.laneType
      }
    });

    const querySpec = this.readObject(run.querySpec) ?? {};
    const rawAccountHypotheses = this.readArrayOfObjects(querySpec.accountHypotheses);
    const rawContactHypotheses = this.readArrayOfObjects(querySpec.contactHypotheses);
    const rawGeographyAssessments = this.readArrayOfObjects(querySpec.geographyAssessments);

    const fallbackAccount = run.seedResearchProfile
      ? [{ accountName: run.seedResearchProfile.sourceLabel ?? "Seed-derived account", evidenceBundle: { source: "seed_profile" } }]
      : [{ accountName: "Discovery candidate", evidenceBundle: { source: "discovery_anchor" } }];
    const accountInputs = rawAccountHypotheses.length > 0 ? rawAccountHypotheses : fallbackAccount;
    const contactInputs = rawContactHypotheses.length > 0 ? rawContactHypotheses : [{ firstName: "Research", lastName: "Contact" }];
    const geoInputs = rawGeographyAssessments.length > 0 ? rawGeographyAssessments : [{ targetType: "RUN", geographyInput: "unknown" }];

    const accountHypotheses = await this.persistAccountHypotheses(
      run.id,
      run.clientId,
      run.campaignId ?? undefined,
      accountInputs
    );
    const accountRefByKey = new Map(accountHypotheses.map((item) => [item.hypothesisKey ?? item.id, item.id]));

    await this.persistContactHypotheses(
      run.id,
      run.clientId,
      run.campaignId ?? undefined,
      contactInputs,
      (ref) => (ref ? accountRefByKey.get(ref) : undefined)
    );
    await this.persistGeographyAssessments(
      run.id,
      run.clientId,
      run.campaignId ?? undefined,
      geoInputs
    );

    const finishedAt = new Date();
    const durationMs = Math.max(1, finishedAt.getTime() - startedAt.getTime());

    const completed = await prisma.researchRun.update({
      where: { id: run.id },
      data: {
        status: "COMPLETED",
        completedAt: finishedAt,
        durationMs,
        reviewRecommendation: "CANONICALIZATION_PENDING",
        evidenceSummary: this.toJsonInput({
          retrievalTargets: this.readArray(querySpec.retrievalTargets),
          promptVersion: run.promptVersion,
          toolPolicyVersion: run.toolPolicyVersion,
          workerJobId: jobId
        }),
        countersSummary: this.toJsonInput({
          accountHypotheses: accountInputs.length,
          contactHypotheses: contactInputs.length,
          geographyAssessments: geoInputs.length
        })
      }
    });

    if (run.seedResearchProfileId) {
      await prisma.seedResearchProfile.update({
        where: { id: run.seedResearchProfileId },
        data: { status: "RESEARCH_COMPLETED" }
      });
    }

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "research_run",
      entityId: run.id,
      eventType: moduleScope("ingestion", "research_run_completed"),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        durationMs,
        reviewRecommendation: completed.reviewRecommendation,
        workerJobId: jobId
      }
    });

    return this.getRun(run.id);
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
    hypotheses: Array<Record<string, unknown>> | CreateResearchDiscoveryRunDto["accountHypotheses"] | CreateSeedGuidedResearchRunDto["accountHypotheses"]
  ) {
    const created = [] as Array<{ id: string; hypothesisKey: string | null }>;
    for (let index = 0; index < (hypotheses?.length ?? 0); index += 1) {
      const hypothesis = hypotheses![index]! as Record<string, unknown>;
      const row = await prisma.accountHypothesis.create({
        data: {
          researchRunId: runId,
          clientId,
          campaignId,
          status: "HYPOTHESIS_CREATED",
          hypothesisKey: `account-${index + 1}`,
          accountName: this.readString(hypothesis.accountName, "Account hypothesis"),
          websiteOrDomain: this.readOptionalString(hypothesis.websiteOrDomain),
          geography: this.readOptionalString(hypothesis.geography),
          accountType: this.readOptionalString(hypothesis.accountType),
          industrySegment: this.readOptionalString(hypothesis.industrySegment),
          confidence: this.readOptionalNumber(hypothesis.confidence),
          evidenceBundle: this.toJsonInput(this.readObject(hypothesis.evidenceBundle))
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
    hypotheses: Array<Record<string, unknown>> | CreateResearchDiscoveryRunDto["contactHypotheses"] | CreateSeedGuidedResearchRunDto["contactHypotheses"],
    resolveAccountHypothesisId: (ref: string | undefined) => string | undefined
  ) {
    for (let index = 0; index < (hypotheses?.length ?? 0); index += 1) {
      const hypothesis = hypotheses![index]! as Record<string, unknown>;
      await prisma.contactHypothesis.create({
        data: {
          researchRunId: runId,
          clientId,
          campaignId,
          accountHypothesisId: resolveAccountHypothesisId(this.readOptionalString(hypothesis.accountHypothesisRef)),
          status: "HYPOTHESIS_CREATED",
          hypothesisKey: `contact-${index + 1}`,
          firstName: this.readString(hypothesis.firstName, "Research"),
          lastName: this.readOptionalString(hypothesis.lastName),
          title: this.readOptionalString(hypothesis.title),
          email: this.readOptionalString(hypothesis.email),
          phone: this.readOptionalString(hypothesis.phone),
          location: this.readOptionalString(hypothesis.location),
          confidence: this.readOptionalNumber(hypothesis.confidence),
          evidenceBundle: this.toJsonInput(this.readObject(hypothesis.evidenceBundle))
        }
      });
    }
  }

  private async persistGeographyAssessments(
    runId: string,
    clientId: string,
    campaignId: string | undefined,
    assessments: Array<Record<string, unknown>> | CreateResearchDiscoveryRunDto["geographyAssessments"] | CreateSeedGuidedResearchRunDto["geographyAssessments"]
  ) {
    for (const assessment of assessments ?? []) {
      const row = assessment as Record<string, unknown>;
      const geographyInput = this.readOptionalString(row.geographyInput)?.trim() ?? "";
      await prisma.geographyAssessment.create({
        data: {
          researchRunId: runId,
          clientId,
          campaignId,
          targetType: this.readString(row.targetType, "RUN"),
          targetRef: this.readOptionalString(row.targetRef),
          geographyInput: this.readOptionalString(row.geographyInput),
          status: geographyInput.length > 0 ? "IN_SCOPE" : "NEEDS_REVIEW",
          rationale: this.readOptionalString(row.rationale),
          evidenceBundle: this.toJsonInput(this.readObject(row.evidenceBundle))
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
      | "research_run_completed"
      | "research_run_reused",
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

  private buildJobData(run: { id: string; laneType: "DISCOVERY" | "SEED_GUIDED"; campaignId: string | null; seedResearchProfileId: string | null; promptVersion: string | null; toolPolicyVersion: string | null }, context: TenantRequestContext): CandidateResearchJobData {
    return {
      runId: run.id,
      mode: run.laneType,
      campaignId: run.campaignId ?? undefined,
      seedResearchProfileId: run.seedResearchProfileId ?? undefined,
      enqueuedAt: new Date().toISOString(),
      correlationId: context.requestId ?? `research-${run.id}`,
      attemptNumber: 1,
      promptVersion: run.promptVersion ?? undefined,
      toolPolicyVersion: run.toolPolicyVersion ?? undefined
    };
  }

  private computeFingerprint(input: {
    campaignId: string | undefined;
    mode: "DISCOVERY" | "SEED_GUIDED";
    seedResearchProfileId?: string;
    discoveryAnchor?: Record<string, unknown>;
    promptVersion?: string;
    toolPolicyVersion?: string;
  }) {
    const payload = {
      campaignId: input.campaignId ?? null,
      mode: input.mode,
      seedResearchProfileId: input.seedResearchProfileId ?? null,
      discoveryAnchor: input.discoveryAnchor ?? null,
      promptVersion: input.promptVersion ?? "default",
      toolPolicyVersion: input.toolPolicyVersion ?? "default"
    };
    return JSON.stringify(payload);
  }

  private async findInFlightByFingerprint(fingerprint: string) {
    const existing = await prisma.researchRun.findFirst({
      where: {
        idempotencyFingerprint: fingerprint,
        status: {
          in: ["QUEUED", "RUNNING"]
        }
      },
      orderBy: [{ createdAt: "desc" }]
    });
    if (!existing) {
      return null;
    }
    return this.getRun(existing.id);
  }

  private readString(value: unknown, fallback: string) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
    return fallback;
  }

  private readOptionalString(value: unknown) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
    return undefined;
  }

  private readOptionalNumber(value: unknown) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    return undefined;
  }

  private readArray(value: unknown) {
    return Array.isArray(value) ? value : [];
  }

  private readObject(value: unknown): Record<string, unknown> | undefined {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
    return undefined;
  }

  private readArrayOfObjects(value: unknown): Array<Record<string, unknown>> {
    if (!Array.isArray(value)) {
      return [];
    }
    return value.filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null);
  }
}

