import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import { JOB_NAMES, type CandidateResearchJobData } from "@repo/contracts";
import { prisma, type Prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { enqueueCandidateResearchJob } from "../../common/queues/candidate-research.queue";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CandidateGeographyVerificationService } from "./candidate-geography-verification.service";
import { CandidateOutboundHandoffService } from "./candidate-outbound-handoff.service";
import { CandidateSendabilityGateService } from "./candidate-sendability-gate.service";
import { CanonicalAccountIdentityService } from "./canonical-account-identity.service";
import { CanonicalContactIdentityService } from "./canonical-contact-identity.service";
import { ResearchEvidenceNormalizationService } from "./research-evidence-normalization.service";
import { ResearchRunDeduplicationService } from "./research-run-deduplication.service";
import { CreateResearchDiscoveryRunDto } from "./dto/create-research-discovery-run.dto";
import { CreateSeedGuidedResearchRunDto } from "./dto/create-seed-guided-research-run.dto";
import { CreateSeedResearchProfileDto } from "./dto/create-seed-research-profile.dto";
import { GetCandidateGeographyDto } from "./dto/get-candidate-geography.dto";
import { GetCandidateSendabilityDto } from "./dto/get-candidate-sendability.dto";
import { HandoffResearchCandidateDto } from "./dto/handoff-research-candidate.dto";
import { ListSendableQueueDto } from "./dto/list-sendable-queue.dto";
import { ListResearchRunsDto } from "./dto/list-research-runs.dto";
import { ListResearchDuplicatesDto } from "./dto/list-research-duplicates.dto";
import { ListSeedResearchProfilesDto } from "./dto/list-seed-research-profiles.dto";
import { RerunCandidateGeographyDto } from "./dto/rerun-candidate-geography.dto";
import { ResearchPromptContractBuilderService } from "./research-prompt-contract-builder.service";
import { ResearchStructuredOutputValidatorService } from "./research-structured-output-validator.service";

@Injectable()
export class CandidateResearchOrchestrationService {
  private readonly env = loadAppEnv();

  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly candidateGeographyVerificationService: CandidateGeographyVerificationService,
    private readonly candidateSendabilityGateService: CandidateSendabilityGateService,
    private readonly candidateOutboundHandoffService: CandidateOutboundHandoffService,
    private readonly researchPromptContractBuilderService: ResearchPromptContractBuilderService,
    private readonly researchStructuredOutputValidatorService: ResearchStructuredOutputValidatorService,
    private readonly canonicalAccountIdentityService: CanonicalAccountIdentityService,
    private readonly canonicalContactIdentityService: CanonicalContactIdentityService,
    private readonly researchEvidenceNormalizationService: ResearchEvidenceNormalizationService,
    private readonly researchRunDeduplicationService: ResearchRunDeduplicationService
  ) {}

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
        geoVerificationPromptVersion: "v1",
        toolPolicyVersion: dto.toolPolicyVersion,
        outputSchemaVersion: "v1",
        confidenceSchemaVersion: "v1",
        contractValidationStatus: "PENDING",
        structuredOutputStatus: "PENDING",
        requestId: context.requestId,
        querySpec: this.toJsonInput({
          ...(dto.querySpec ?? {}),
          anchors: anchor,
          accountHypotheses: dto.accountHypotheses,
          contactHypotheses: dto.contactHypotheses,
          geographyAssessments: dto.geographyAssessments
        })
      } as any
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
        geoVerificationPromptVersion: "v1",
        toolPolicyVersion: dto.toolPolicyVersion,
        outputSchemaVersion: "v1",
        confidenceSchemaVersion: "v1",
        contractValidationStatus: "PENDING",
        structuredOutputStatus: "PENDING",
        requestId: context.requestId,
        querySpec: this.toJsonInput({
          ...(dto.querySpec ?? {}),
          accountHypotheses: dto.accountHypotheses,
          contactHypotheses: dto.contactHypotheses,
          geographyAssessments: dto.geographyAssessments
        })
      } as any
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
      geoVerificationPromptVersion: (run as unknown as Record<string, unknown>).geoVerificationPromptVersion,
      toolPolicyVersion: run.toolPolicyVersion,
      outputSchemaVersion: (run as unknown as Record<string, unknown>).outputSchemaVersion,
      confidenceSchemaVersion: (run as unknown as Record<string, unknown>).confidenceSchemaVersion,
      contractValidationStatus: (run as unknown as Record<string, unknown>).contractValidationStatus,
      contractFailureReason: (run as unknown as Record<string, unknown>).contractFailureReason,
      structuredOutputStatus: (run as unknown as Record<string, unknown>).structuredOutputStatus,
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

  async listDuplicateAccounts(input: ListResearchDuplicatesDto) {
    const limit = typeof input.limit === "number" ? Math.min(Math.max(input.limit, 1), 200) : 100;
    return prisma.candidateMergeDecision.findMany({
      where: {
        candidateType: "ACCOUNT_HYPOTHESIS",
        ...(input.clientId ? { clientId: input.clientId } : {}),
        ...(input.campaignId ? { campaignId: input.campaignId } : {}),
        ...(input.decisionStatus ? { decisionStatus: input.decisionStatus } : {})
      },
      orderBy: [{ createdAt: "desc" }],
      take: limit
    });
  }

  async listDuplicateContacts(input: ListResearchDuplicatesDto) {
    const limit = typeof input.limit === "number" ? Math.min(Math.max(input.limit, 1), 200) : 100;
    return prisma.candidateMergeDecision.findMany({
      where: {
        candidateType: "CONTACT_HYPOTHESIS",
        ...(input.clientId ? { clientId: input.clientId } : {}),
        ...(input.campaignId ? { campaignId: input.campaignId } : {}),
        ...(input.decisionStatus ? { decisionStatus: input.decisionStatus } : {})
      },
      orderBy: [{ createdAt: "desc" }],
      take: limit
    });
  }

  async mergeAccount(input: { accountHypothesisId: string; canonicalAccountId: string; decisionReason?: string }, context: TenantRequestContext) {
    const hypothesis = await prisma.accountHypothesis.findUnique({ where: { id: input.accountHypothesisId } });
    if (!hypothesis) {
      throw new NotFoundException("Account hypothesis not found");
    }

    await prisma.accountHypothesis.update({
      where: { id: hypothesis.id },
      data: {
        canonicalAccountId: input.canonicalAccountId,
        accountMergeStatus: "MATCHED",
        mergeDecision: "approved"
      }
    });

    const decision = await prisma.candidateMergeDecision.create({
      data: {
        clientId: hypothesis.clientId,
        campaignId: hypothesis.campaignId,
        researchRunId: hypothesis.researchRunId,
        accountHypothesisId: hypothesis.id,
        candidateType: "ACCOUNT_HYPOTHESIS",
        canonicalRecordId: input.canonicalAccountId,
        decisionStatus: "APPROVED",
        decisionReason: input.decisionReason,
        decidedBy: this.resolveRequestedBy(context),
        decidedAt: new Date()
      }
    });

    await this.writeResearchEvent(hypothesis.researchRunId, "research_run_completed", context, {
      action: "merge_account",
      decisionId: decision.id,
      hypothesisId: hypothesis.id
    });

    return decision;
  }

  async mergeContact(input: { contactHypothesisId: string; canonicalContactId: string; decisionReason?: string }, context: TenantRequestContext) {
    const hypothesis = await prisma.contactHypothesis.findUnique({ where: { id: input.contactHypothesisId } });
    if (!hypothesis) {
      throw new NotFoundException("Contact hypothesis not found");
    }

    await prisma.contactHypothesis.update({
      where: { id: hypothesis.id },
      data: {
        canonicalContactId: input.canonicalContactId,
        contactMergeStatus: "MATCHED",
        mergeDecision: "approved"
      }
    });

    const decision = await prisma.candidateMergeDecision.create({
      data: {
        clientId: hypothesis.clientId,
        campaignId: hypothesis.campaignId,
        researchRunId: hypothesis.researchRunId,
        contactHypothesisId: hypothesis.id,
        candidateType: "CONTACT_HYPOTHESIS",
        canonicalRecordId: input.canonicalContactId,
        decisionStatus: "APPROVED",
        decisionReason: input.decisionReason,
        decidedBy: this.resolveRequestedBy(context),
        decidedAt: new Date()
      }
    });

    await this.writeResearchEvent(hypothesis.researchRunId, "research_run_completed", context, {
      action: "merge_contact",
      decisionId: decision.id,
      hypothesisId: hypothesis.id
    });

    return decision;
  }

  async reviewCandidate(input: { candidateType: "ACCOUNT_HYPOTHESIS" | "CONTACT_HYPOTHESIS"; candidateId: string; action: "approve" | "reject"; reason?: string }, context: TenantRequestContext) {
    if (input.candidateType === "ACCOUNT_HYPOTHESIS") {
      const hypothesis = await prisma.accountHypothesis.findUnique({ where: { id: input.candidateId } });
      if (!hypothesis) {
        throw new NotFoundException("Account hypothesis not found");
      }

      const nextStatus = input.action === "approve" ? "CANONICALIZATION_PENDING" : "DISQUALIFIED";
      await prisma.accountHypothesis.update({
        where: { id: hypothesis.id },
        data: {
          status: nextStatus,
          reviewRequiredReason: input.action === "reject" ? input.reason ?? "rejected_by_operator" : null,
          mergeDecision: input.action
        }
      });

      return { candidateType: input.candidateType, candidateId: hypothesis.id, action: input.action };
    }

    const hypothesis = await prisma.contactHypothesis.findUnique({ where: { id: input.candidateId } });
    if (!hypothesis) {
      throw new NotFoundException("Contact hypothesis not found");
    }

    const nextStatus = input.action === "approve" ? "CANONICALIZATION_PENDING" : "DISQUALIFIED";
    await prisma.contactHypothesis.update({
      where: { id: hypothesis.id },
      data: {
        status: nextStatus,
        reviewRequiredReason: input.action === "reject" ? input.reason ?? "rejected_by_operator" : null,
        mergeDecision: input.action
      }
    });

    await this.writeResearchEvent(hypothesis.researchRunId, "research_run_completed", context, {
      action: "review_candidate",
      candidateType: input.candidateType,
      candidateId: hypothesis.id,
      decision: input.action
    });

    return { candidateType: input.candidateType, candidateId: hypothesis.id, action: input.action };
  }

  async getCandidateProvenance(input: { candidateType: "ACCOUNT_HYPOTHESIS" | "CONTACT_HYPOTHESIS"; candidateId: string }) {
    return prisma.fieldProvenance.findMany({
      where: {
        ...(input.candidateType === "ACCOUNT_HYPOTHESIS"
          ? { accountHypothesisId: input.candidateId }
          : { contactHypothesisId: input.candidateId })
      },
      orderBy: [{ captureTimestamp: "desc" }, { createdAt: "desc" }]
    });
  }

  async getCandidateGeography(input: GetCandidateGeographyDto) {
    return prisma.geographyAssessment.findMany({
      where:
        input.candidateType === "ACCOUNT_HYPOTHESIS"
          ? ({ OR: [{ accountHypothesisId: input.candidateId } as any, { targetRef: input.candidateId, targetType: "ACCOUNT_HYPOTHESIS" }] } as any)
          : ({ OR: [{ contactHypothesisId: input.candidateId } as any, { targetRef: input.candidateId, targetType: "CONTACT_HYPOTHESIS" }] } as any),
      orderBy: [{ createdAt: "desc" }]
    });
  }

  async rerunCandidateGeography(input: RerunCandidateGeographyDto, context: TenantRequestContext) {
    const candidate =
      input.candidateType === "ACCOUNT_HYPOTHESIS"
        ? await prisma.accountHypothesis.findUnique({ where: { id: input.candidateId } })
        : await prisma.contactHypothesis.findUnique({ where: { id: input.candidateId } });
    if (!candidate) {
      throw new NotFoundException("Research candidate not found");
    }

    await this.candidateGeographyVerificationService.evaluateForRun({
      runId: candidate.researchRunId,
      clientId: candidate.clientId,
      campaignId: candidate.campaignId ?? undefined
    });

    await this.writeResearchEvent(candidate.researchRunId, "research_run_completed", context, {
      action: "rerun_candidate_geography",
      candidateType: input.candidateType,
      candidateId: input.candidateId,
      reason: input.reason,
      forceLlm: input.forceLlm ?? false
    });

    return this.getCandidateGeography({ candidateType: input.candidateType, candidateId: input.candidateId });
  }

  async getCandidateSendability(input: GetCandidateSendabilityDto) {
    const decision = await this.candidateSendabilityGateService.evaluateCandidate(input);
    if (!decision) {
      throw new NotFoundException("Research candidate not found");
    }
    return decision;
  }

  async handoffCandidate(input: HandoffResearchCandidateDto, context: TenantRequestContext) {
    await this.candidateSendabilityGateService.evaluateCandidate({
      candidateType: input.candidateType,
      candidateId: input.candidateId
    });

    const result = await this.candidateOutboundHandoffService.handoffContactHypothesis(input.candidateId, context);
    await this.writeResearchEvent(input.candidateId, "research_run_completed", context, {
      action: "handoff_candidate",
      candidateType: input.candidateType,
      candidateId: input.candidateId,
      handoffId: result.handoffId
    });
    return result;
  }

  async listSendableQueue(input: ListSendableQueueDto) {
    return this.candidateSendabilityGateService.listSendableQueue(input);
  }

  async processRun(runId: string, executionToken?: string) {
    if (!executionToken) {
      throw new UnauthorizedException("internal_token_missing");
    }
    if (executionToken !== this.env.LLM_EXECUTION_INTERNAL_TOKEN) {
      throw new UnauthorizedException("internal_token_invalid");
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

    try {
      await this.researchPromptContractBuilderService.build(run.id);
      await prisma.researchRun.update({
        where: { id: run.id },
        data: {
          contractValidationStatus: "PASSED",
          contractFailureReason: null
        } as any
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "prompt_contract_validation_failed";
      await prisma.researchRun.update({
        where: { id: run.id },
        data: {
          status: "REVIEW_REQUIRED",
          contractValidationStatus: "FAILED",
          contractFailureReason: reason,
          reviewRecommendation: "REVIEW_REQUIRED",
          lastError: reason
        } as any
      });
      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "research_run",
        entityId: run.id,
        eventType: moduleScope("ingestion", "prompt_contract_validation_failed"),
        eventSource: "SYSTEM_RULE",
        normalizedPayload: { reason }
      });
      return this.getRun(run.id);
    }

    const rawAccountHypotheses = this.readArrayOfObjects(querySpec.accountHypotheses);
    const rawContactHypotheses = this.readArrayOfObjects(querySpec.contactHypotheses);
    const rawGeographyAssessments = this.readArrayOfObjects(querySpec.geographyAssessments);

    const fallbackAccount = run.seedResearchProfile
      ? [{ accountName: run.seedResearchProfile.sourceLabel ?? "Seed-derived account", evidenceBundle: { source: "seed_profile" } }]
      : [{ accountName: "Discovery candidate", evidenceBundle: { source: "discovery_anchor" } }];
    const accountInputs = rawAccountHypotheses.length > 0 ? rawAccountHypotheses : fallbackAccount;
    const contactInputs = rawContactHypotheses.length > 0 ? rawContactHypotheses : [{ firstName: "Research", lastName: "Contact" }];
    const geoInputs = rawGeographyAssessments.length > 0 ? rawGeographyAssessments : [{ targetType: "RUN", geographyInput: "unknown" }];

    const structuredValidation = this.researchStructuredOutputValidatorService.validate({
      accountHypothesis: accountInputs[0] ?? {},
      contactHypotheses: contactInputs,
      geographyAssessment: geoInputs[0] ?? {},
      evidence: [{ type: "source_capture", supports: ["account", "contact", "geography"] }],
      gaps: [],
      conflicts: [],
      reviewRecommendation: "AUTO_CONTINUE"
    });

    if (!structuredValidation.ok) {
      const reason = `structured_output_invalid:${structuredValidation.reason}`;
      await prisma.researchRun.update({
        where: { id: run.id },
        data: {
          status: "REVIEW_REQUIRED",
          structuredOutputStatus: "FAILED",
          reviewRecommendation: "REVIEW_REQUIRED",
          lastError: reason
        } as any
      });
      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "research_run",
        entityId: run.id,
        eventType: moduleScope("ingestion", "structured_output_validation_failed"),
        eventSource: "SYSTEM_RULE",
        normalizedPayload: { reason, fallbackToReviewRequired: true }
      });
      return this.getRun(run.id);
    }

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

    await this.applyCanonicalizationForRun(run.id, {
      principalId: "system",
      requestId: run.requestId ?? `req-${run.id}`
    });

    const geographySummary = await this.candidateGeographyVerificationService.evaluateForRun({
      runId: run.id,
      clientId: run.clientId,
      campaignId: run.campaignId ?? undefined
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "research_run",
      entityId: run.id,
      eventType: moduleScope("ingestion", "geography_verification_completed"),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        thresholdUsed: geographySummary.threshold,
        createdAssessments: geographySummary.createdAssessments
      }
    });

    const [accountRows, contactRows] = await Promise.all([
      prisma.accountHypothesis.findMany({ where: { researchRunId: run.id } }),
      prisma.contactHypothesis.findMany({ where: { researchRunId: run.id } })
    ]);

    for (const row of accountRows) {
      const decision = await this.candidateSendabilityGateService.evaluateCandidate({
        candidateType: "ACCOUNT_HYPOTHESIS",
        candidateId: row.id
      });
      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "account_hypothesis",
        entityId: row.id,
        eventType: moduleScope("ingestion", "sendability_decision_recorded"),
        eventSource: "SYSTEM_RULE",
        normalizedPayload: decision ?? { candidateType: "ACCOUNT_HYPOTHESIS", candidateId: row.id, approved: false }
      });
    }
    for (const row of contactRows) {
      const decision = await this.candidateSendabilityGateService.evaluateCandidate({
        candidateType: "CONTACT_HYPOTHESIS",
        candidateId: row.id
      });
      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "contact_hypothesis",
        entityId: row.id,
        eventType: moduleScope("ingestion", "sendability_decision_recorded"),
        eventSource: "SYSTEM_RULE",
        normalizedPayload: decision ?? { candidateType: "CONTACT_HYPOTHESIS", candidateId: row.id, approved: false }
      });
    }

    await this.researchRunDeduplicationService.markDuplicateRuns(run.id, run.inFlightGroupKey);

    const finishedAt = new Date();
    const durationMs = Math.max(1, finishedAt.getTime() - startedAt.getTime());

    const completed = await prisma.researchRun.update({
      where: { id: run.id },
      data: {
        status: "COMPLETED",
        completedAt: finishedAt,
        durationMs,
        reviewRecommendation: "CANONICALIZATION_PENDING",
        structuredOutputStatus: "PASSED",
        evidenceSummary: this.toJsonInput({
          retrievalTargets: this.readArray(querySpec.retrievalTargets),
          promptVersion: run.promptVersion,
          geoVerificationPromptVersion: (run as unknown as Record<string, unknown>).geoVerificationPromptVersion,
          toolPolicyVersion: run.toolPolicyVersion,
          outputSchemaVersion: (run as unknown as Record<string, unknown>).outputSchemaVersion,
          confidenceSchemaVersion: (run as unknown as Record<string, unknown>).confidenceSchemaVersion,
          workerJobId: jobId
        }),
        countersSummary: this.toJsonInput({
          accountHypotheses: accountInputs.length,
          contactHypotheses: contactInputs.length,
          geographyAssessments: geoInputs.length
        })
      } as any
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

  private async applyCanonicalizationForRun(runId: string, context: TenantRequestContext) {
    const run = await prisma.researchRun.findUnique({ where: { id: runId } });
    if (!run) {
      return;
    }

    const accountHypotheses = await prisma.accountHypothesis.findMany({
      where: { researchRunId: runId },
      orderBy: [{ createdAt: "asc" }]
    });

    for (const account of accountHypotheses) {
      const accountResolution = await this.canonicalAccountIdentityService.resolve({
        clientId: run.clientId,
        accountName: account.accountName,
        websiteOrDomain: account.websiteOrDomain ?? undefined,
        geography: account.geography ?? undefined
      });

      const accountNeedsReview = accountResolution.accountMergeStatus === "AMBIGUOUS" || accountResolution.accountMergeStatus === "CONFLICT";

      await prisma.accountHypothesis.update({
        where: { id: account.id },
        data: {
          canonicalAccountId: accountResolution.canonicalAccountId,
          canonicalMatchCandidateId: accountResolution.canonicalMatchCandidateId,
          matchConfidence: accountResolution.matchConfidence,
          accountMergeStatus: accountResolution.accountMergeStatus,
          accountConflictFlags: accountResolution.accountConflictFlags,
          reviewRequiredReason: accountNeedsReview ? "ambiguous_account_match" : null,
          status: accountNeedsReview ? "REVIEW_REQUIRED" : account.status
        }
      });

      const evidence = await this.ensureEvidenceRecord({
        runId,
        clientId: run.clientId,
        campaignId: run.campaignId ?? undefined,
        sourceType: "ACCOUNT_HYPOTHESIS",
        sourceUrl: undefined,
        payload: account.evidenceBundle ?? {
          accountName: account.accountName,
          websiteOrDomain: account.websiteOrDomain,
          geography: account.geography
        }
      });

      await prisma.fieldProvenance.createMany({
        data: [
          {
            clientId: run.clientId,
            campaignId: run.campaignId,
            researchRunId: runId,
            accountHypothesisId: account.id,
            evidenceId: evidence.id,
            field: "businessName",
            valueSnapshot: account.accountName,
            sourceType: "ACCOUNT_HYPOTHESIS",
            sourceUrl: evidence.sourceUrl,
            assertionType: "DIRECT",
            confidence: account.confidence ?? undefined,
            captureTimestamp: evidence.capturedAt
          },
          {
            clientId: run.clientId,
            campaignId: run.campaignId,
            researchRunId: runId,
            accountHypothesisId: account.id,
            evidenceId: evidence.id,
            field: "domain",
            valueSnapshot: account.websiteOrDomain ?? undefined,
            sourceType: "ACCOUNT_HYPOTHESIS",
            sourceUrl: evidence.sourceUrl,
            assertionType: "DIRECT",
            confidence: account.confidence ?? undefined,
            captureTimestamp: evidence.capturedAt
          },
          {
            clientId: run.clientId,
            campaignId: run.campaignId,
            researchRunId: runId,
            accountHypothesisId: account.id,
            evidenceId: evidence.id,
            field: "geography",
            valueSnapshot: account.geography ?? undefined,
            sourceType: "ACCOUNT_HYPOTHESIS",
            sourceUrl: evidence.sourceUrl,
            assertionType: "DIRECT",
            confidence: account.confidence ?? undefined,
            captureTimestamp: evidence.capturedAt
          }
        ],
        skipDuplicates: false
      });

      if (accountNeedsReview) {
        await prisma.candidateMergeDecision.create({
          data: {
            clientId: run.clientId,
            campaignId: run.campaignId,
            researchRunId: runId,
            accountHypothesisId: account.id,
            candidateType: "ACCOUNT_HYPOTHESIS",
            duplicateCandidateId: accountResolution.canonicalMatchCandidateId,
            decisionStatus: "PROPOSED",
            decisionReason: "ambiguous_account_match",
            conflictFlags: accountResolution.accountConflictFlags
          }
        });
      }
    }

    const contactHypotheses = await prisma.contactHypothesis.findMany({
      where: { researchRunId: runId },
      include: { accountHypothesis: true },
      orderBy: [{ createdAt: "asc" }]
    });

    const linkedCanonicalContactIds: string[] = [];

    for (const contact of contactHypotheses) {
      const contactResolution = await this.canonicalContactIdentityService.resolve({
        clientId: run.clientId,
        canonicalAccountId: contact.accountHypothesis?.canonicalAccountId ?? undefined,
        email: contact.email ?? undefined,
        profileUrl: undefined,
        firstName: contact.firstName,
        lastName: contact.lastName ?? undefined,
        title: contact.title ?? undefined
      });

      const contactNeedsReview = contactResolution.contactMergeStatus === "AMBIGUOUS" || contactResolution.contactMergeStatus === "CONFLICT";

      await prisma.contactHypothesis.update({
        where: { id: contact.id },
        data: {
          canonicalContactId: contactResolution.canonicalContactId,
          canonicalMatchCandidateId: contactResolution.canonicalMatchCandidateId,
          matchConfidence: contactResolution.matchConfidence,
          contactMergeStatus: contactResolution.contactMergeStatus,
          contactConflictFlags: contactResolution.contactConflictFlags,
          reviewRequiredReason: contactNeedsReview ? "ambiguous_contact_match" : null,
          status: contactNeedsReview ? "REVIEW_REQUIRED" : contact.status
        }
      });

      if (contactResolution.canonicalContactId) {
        linkedCanonicalContactIds.push(contactResolution.canonicalContactId);
      }

      const evidence = await this.ensureEvidenceRecord({
        runId,
        clientId: run.clientId,
        campaignId: run.campaignId ?? undefined,
        sourceType: "CONTACT_HYPOTHESIS",
        sourceUrl: undefined,
        payload: contact.evidenceBundle ?? {
          firstName: contact.firstName,
          lastName: contact.lastName,
          title: contact.title,
          email: contact.email
        }
      });

      await prisma.fieldProvenance.createMany({
        data: [
          {
            clientId: run.clientId,
            campaignId: run.campaignId,
            researchRunId: runId,
            contactHypothesisId: contact.id,
            evidenceId: evidence.id,
            field: "contactFullName",
            valueSnapshot: `${contact.firstName} ${contact.lastName ?? ""}`.trim(),
            sourceType: "CONTACT_HYPOTHESIS",
            sourceUrl: evidence.sourceUrl,
            assertionType: "DIRECT",
            confidence: contact.confidence ?? undefined,
            captureTimestamp: evidence.capturedAt
          },
          {
            clientId: run.clientId,
            campaignId: run.campaignId,
            researchRunId: runId,
            contactHypothesisId: contact.id,
            evidenceId: evidence.id,
            field: "title",
            valueSnapshot: contact.title ?? undefined,
            sourceType: "CONTACT_HYPOTHESIS",
            sourceUrl: evidence.sourceUrl,
            assertionType: "DIRECT",
            confidence: contact.confidence ?? undefined,
            captureTimestamp: evidence.capturedAt
          },
          {
            clientId: run.clientId,
            campaignId: run.campaignId,
            researchRunId: runId,
            contactHypothesisId: contact.id,
            evidenceId: evidence.id,
            field: "email",
            valueSnapshot: contact.email ?? undefined,
            sourceType: "CONTACT_HYPOTHESIS",
            sourceUrl: evidence.sourceUrl,
            assertionType: contact.email ? "DIRECT" : "INFERRED",
            confidence: contact.confidence ?? undefined,
            captureTimestamp: evidence.capturedAt
          }
        ],
        skipDuplicates: false
      });

      if (contactNeedsReview) {
        await prisma.candidateMergeDecision.create({
          data: {
            clientId: run.clientId,
            campaignId: run.campaignId,
            researchRunId: runId,
            contactHypothesisId: contact.id,
            candidateType: "CONTACT_HYPOTHESIS",
            duplicateCandidateId: contactResolution.canonicalMatchCandidateId,
            decisionStatus: "PROPOSED",
            decisionReason: "ambiguous_contact_match",
            conflictFlags: contactResolution.contactConflictFlags
          }
        });
      }
    }

    const accountForRun = await prisma.accountHypothesis.findFirst({
      where: { researchRunId: runId, canonicalAccountId: { not: null } },
      orderBy: [{ createdAt: "asc" }]
    });

    await prisma.researchRun.update({
      where: { id: runId },
      data: {
        linkedCanonicalAccountId: accountForRun?.canonicalAccountId ?? null,
        linkedCanonicalContactIds: Array.from(new Set(linkedCanonicalContactIds))
      }
    });

    if (run.seedResearchProfileId) {
      await prisma.seedResearchProfile.update({
        where: { id: run.seedResearchProfileId },
        data: {
          linkedCanonicalAccountId: accountForRun?.canonicalAccountId ?? null,
          lastResearchRunId: runId
        }
      });
    }
  }

  private async ensureEvidenceRecord(input: {
    runId: string;
    clientId: string;
    campaignId?: string;
    sourceType: string;
    sourceUrl?: string;
    payload: unknown;
  }) {
    const normalizedSourceUrl = this.researchEvidenceNormalizationService.normalizeSourceUrl(input.sourceUrl);
    const contentHash = this.researchEvidenceNormalizationService.contentHash(input.payload);
    const snippetHash = this.researchEvidenceNormalizationService.snippetHash(typeof input.payload === "string" ? input.payload : undefined);
    const sourceHost = this.researchEvidenceNormalizationService.sourceHost(normalizedSourceUrl);

    const existing = await prisma.researchEvidence.findFirst({
      where: {
        researchRunId: input.runId,
        contentHash
      }
    });
    if (existing) {
      return existing;
    }

    return prisma.researchEvidence.create({
      data: {
        researchRunId: input.runId,
        clientId: input.clientId,
        campaignId: input.campaignId,
        evidenceType: "SOURCE_CAPTURE",
        sourceType: input.sourceType,
        sourceUrl: input.sourceUrl,
        normalizedSourceUrl,
        sourceHost,
        contentHash,
        snippetHash,
        payload: input.payload as Prisma.InputJsonValue,
        capturedAt: new Date()
      }
    });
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
    const icp = this.readObject(campaign.icpDefinition);
    const geo = this.readObject(campaign.geographyScope);
    if (!icp || !geo || !campaign.personalizationMode) {
      throw new BadRequestException("missing_required_campaign_or_safety_context");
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

