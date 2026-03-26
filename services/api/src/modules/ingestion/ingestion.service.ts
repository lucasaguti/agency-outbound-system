import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import {
  FitStatus,
  IngestionCandidateStatus,
  IngestionRunStatus,
  IngestionSourceType,
  prisma,
  type Prisma
} from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { DedupeService } from "../dedupe/dedupe.service";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { MockPrimaryAccountSourceAdapter } from "./adapters/mock-primary-account-source.adapter";
import { MockSecondaryValidationAdapter } from "./adapters/mock-secondary-validation.adapter";
import type { PrimaryAccountSourceCandidate, PrimaryAccountSourceOutput } from "./adapters/primary-account-source.adapter";
import type { SecondaryValidationOutput } from "./adapters/secondary-validation.adapter";
import { CreateAccountIngestionRunDto } from "./dto/create-account-ingestion-run.dto";
import { ListAccountCandidatesDto } from "./dto/list-account-candidates.dto";
import { ListIngestionRunsDto } from "./dto/list-ingestion-runs.dto";
import { AccountCanonicalizationPolicy } from "./policies/account-canonicalization.policy";
import { AccountIngestionGuardrailsPolicy } from "./policies/account-ingestion-guardrails.policy";

@Injectable()
export class IngestionService {
  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly dedupeService: DedupeService,
    private readonly canonicalizationPolicy: AccountCanonicalizationPolicy,
    private readonly guardrailsPolicy: AccountIngestionGuardrailsPolicy,
    private readonly mockPrimaryAccountSourceAdapter: MockPrimaryAccountSourceAdapter,
    private readonly mockSecondaryValidationAdapter: MockSecondaryValidationAdapter
  ) {}

  async createAccountRun(dto: CreateAccountIngestionRunDto, context: TenantRequestContext) {
    const campaign = await prisma.campaign.findUnique({ where: { id: dto.campaignId } });
    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }
    if (campaign.clientId !== dto.clientId) {
      throw new BadRequestException("campaign/client mismatch");
    }

    const client = await prisma.client.findUnique({ where: { id: dto.clientId } });
    if (!client) {
      throw new NotFoundException("Client not found");
    }

    const primaryAdapter = this.resolvePrimaryAdapter(dto.primarySource);
    const secondaryAdapters = this.resolveSecondaryAdapters(dto.secondaryValidationSources ?? []);
    const limit = typeof dto.limit === "number" ? Math.min(Math.max(dto.limit, 1), 200) : 50;

    const querySpec = {
      clientId: dto.clientId,
      campaignId: dto.campaignId,
      primarySource: dto.primarySource,
      secondaryValidationSources: dto.secondaryValidationSources ?? [],
      limit,
      icpOverride: dto.icpOverride,
      geographyOverride: dto.geographyOverride,
      dryRun: dto.dryRun ?? false
    };

    const run = await prisma.ingestionRun.create({
      data: {
        clientId: dto.clientId,
        campaignId: dto.campaignId,
        runType: "account_sourcing",
        status: IngestionRunStatus.CREATED,
        requestedBy: context.principalId ?? context.operatorUserId ?? "system",
        querySpec: this.toJsonInput(querySpec),
        dryRun: dto.dryRun ?? false
      }
    });

    await this.writeRunEvent(run.id, "account_ingestion_run_created", context, {
      clientId: dto.clientId,
      campaignId: dto.campaignId,
      querySpec
    });

    await prisma.ingestionRun.update({
      where: { id: run.id },
      data: {
        status: IngestionRunStatus.RUNNING,
        startedAt: new Date()
      }
    });

    const counters = {
      discovered: 0,
      validated: 0,
      rejected: 0,
      imported: 0,
      duplicate: 0,
      error: 0
    };

    try {
      const primaryExecution = await this.startSourceExecution({
        ingestionRunId: run.id,
        sourceType: IngestionSourceType.PRIMARY_ACCOUNT_SOURCE,
        sourceName: primaryAdapter.sourceName,
        requestPayload: querySpec
      });

      const primaryOutput = await primaryAdapter.discoverAccounts({
        clientId: dto.clientId,
        campaignId: dto.campaignId,
        limit,
        icpDefinition: dto.icpOverride ?? this.readObject(campaign.icpDefinition),
        geographyScope: dto.geographyOverride ?? this.readObject(campaign.geographyScope)
      });

      await this.completeSourceExecution(primaryExecution.id, IngestionRunStatus.COMPLETED, {
        sourceName: primaryOutput.sourceName,
        candidateCount: primaryOutput.candidates.length,
        warnings: primaryOutput.warnings ?? []
      });

      for (const candidate of primaryOutput.candidates) {
        counters.discovered += 1;
        await this.writeCandidateEvent(run.id, "account_candidate_discovered", context, {
          rawSourceId: candidate.rawSourceId,
          accountName: candidate.accountName,
          websiteOrDomain: candidate.websiteOrDomain
        });

        const evaluation = this.guardrailsPolicy.evaluate({
          candidate,
          icpDefinition: dto.icpOverride ?? this.readObject(campaign.icpDefinition),
          geographyScope: dto.geographyOverride ?? this.readObject(campaign.geographyScope)
        });

        if (!evaluation.accepted) {
          counters.rejected += 1;
          await prisma.accountCandidate.create({
            data: {
              ingestionRunId: run.id,
              sourceExecutionId: primaryExecution.id,
              clientId: dto.clientId,
              campaignId: dto.campaignId,
              rawSourceId: candidate.rawSourceId,
              accountName: candidate.accountName,
              websiteOrDomain: candidate.websiteOrDomain,
              geography: candidate.geography,
              accountType: candidate.accountType,
              industrySegment: candidate.industrySegment,
              sourceProvenance: this.toJsonInput({
                adapter: primaryOutput.sourceName,
                retrievedAt: new Date().toISOString(),
                rawPayload: candidate.sourcePayload ?? {},
                rawSourceId: candidate.rawSourceId
              }),
              sourceConfidence: candidate.sourceConfidence,
              canonicalizationKey: this.canonicalizationPolicy.deriveKey(candidate),
              status: IngestionCandidateStatus.REJECTED,
              rejectionReason: evaluation.rejectionReason,
              fitSummary: this.toJsonInput(evaluation.fitSummary),
              validationSummary: this.toJsonInput({ stage: "guardrails" })
            }
          });

          await this.writeCandidateEvent(run.id, "account_candidate_rejected", context, {
            accountName: candidate.accountName,
            rejectionReason: evaluation.rejectionReason
          });
          continue;
        }

        counters.validated += 1;
        await this.writeCandidateEvent(run.id, "account_candidate_validated", context, {
          accountName: candidate.accountName
        });

        const secondaryFindings: SecondaryValidationOutput[] = [];
        for (const adapter of secondaryAdapters) {
          const execution = await this.startSourceExecution({
            ingestionRunId: run.id,
            sourceType: IngestionSourceType.SECONDARY_ACCOUNT_VALIDATION,
            sourceName: adapter.sourceName,
            requestPayload: {
              accountName: candidate.accountName,
              websiteOrDomain: candidate.websiteOrDomain,
              geography: candidate.geography
            }
          });

          const finding = await adapter.validateAccount({
            candidate,
            clientId: dto.clientId,
            campaignId: dto.campaignId
          });
          secondaryFindings.push(finding);

          await this.completeSourceExecution(execution.id, IngestionRunStatus.COMPLETED, {
            ...finding
          });
        }

        const duplicate = await this.dedupeService.detectAccountDuplicate({
          clientId: dto.clientId,
          accountName: candidate.accountName,
          websiteOrDomain: candidate.websiteOrDomain,
          geography: candidate.geography
        });

        if (duplicate) {
          counters.duplicate += 1;
          await prisma.accountCandidate.create({
            data: {
              ingestionRunId: run.id,
              sourceExecutionId: primaryExecution.id,
              clientId: dto.clientId,
              campaignId: dto.campaignId,
              rawSourceId: candidate.rawSourceId,
              accountName: candidate.accountName,
              websiteOrDomain: candidate.websiteOrDomain,
              geography: candidate.geography,
              accountType: candidate.accountType,
              industrySegment: candidate.industrySegment,
              sourceProvenance: this.toJsonInput({
                adapter: primaryOutput.sourceName,
                retrievedAt: new Date().toISOString(),
                rawPayload: candidate.sourcePayload ?? {},
                rawSourceId: candidate.rawSourceId,
                secondaryFindings
              }),
              sourceConfidence: this.computeConfidence(candidate.sourceConfidence, secondaryFindings),
              canonicalizationKey: this.canonicalizationPolicy.deriveKey(candidate),
              status: IngestionCandidateStatus.DUPLICATE,
              linkedAccountId: duplicate.id,
              validationSummary: this.toJsonInput({
                dedupeMatchedBy: duplicate.websiteOrDomain ? "domain_or_name_geo" : "name_geo"
              }),
              fitSummary: this.toJsonInput(evaluation.fitSummary)
            }
          });

          await this.writeCandidateEvent(run.id, "account_candidate_deduplicated", context, {
            accountName: candidate.accountName,
            linkedAccountId: duplicate.id
          });
          continue;
        }

        if (dto.dryRun) {
          await prisma.accountCandidate.create({
            data: {
              ingestionRunId: run.id,
              sourceExecutionId: primaryExecution.id,
              clientId: dto.clientId,
              campaignId: dto.campaignId,
              rawSourceId: candidate.rawSourceId,
              accountName: candidate.accountName,
              websiteOrDomain: candidate.websiteOrDomain,
              geography: candidate.geography,
              accountType: candidate.accountType,
              industrySegment: candidate.industrySegment,
              sourceProvenance: this.toJsonInput({
                adapter: primaryOutput.sourceName,
                retrievedAt: new Date().toISOString(),
                rawPayload: candidate.sourcePayload ?? {},
                rawSourceId: candidate.rawSourceId,
                secondaryFindings,
                dryRun: true
              }),
              sourceConfidence: this.computeConfidence(candidate.sourceConfidence, secondaryFindings),
              canonicalizationKey: this.canonicalizationPolicy.deriveKey(candidate),
              status: IngestionCandidateStatus.VALIDATED,
              validationSummary: this.toJsonInput({ dryRun: true }),
              fitSummary: this.toJsonInput(evaluation.fitSummary)
            }
          });
          continue;
        }

        const createdAccount = await prisma.account.create({
          data: {
            clientId: dto.clientId,
            initialCampaignId: dto.campaignId,
            accountName: candidate.accountName,
            websiteOrDomain: candidate.websiteOrDomain,
            geography: candidate.geography,
            accountType: candidate.accountType,
            industrySegment: candidate.industrySegment,
            fitStatus: FitStatus.UNKNOWN,
            sourceProvenance: this.toJsonInput({
              adapter: primaryOutput.sourceName,
              retrievedAt: new Date().toISOString(),
              rawPayload: candidate.sourcePayload ?? {},
              rawSourceId: candidate.rawSourceId,
              secondaryFindings,
              ingestionRunId: run.id
            })
          }
        });

        counters.imported += 1;
        await prisma.accountCandidate.create({
          data: {
            ingestionRunId: run.id,
            sourceExecutionId: primaryExecution.id,
            clientId: dto.clientId,
            campaignId: dto.campaignId,
            rawSourceId: candidate.rawSourceId,
            accountName: candidate.accountName,
            websiteOrDomain: candidate.websiteOrDomain,
            geography: candidate.geography,
            accountType: candidate.accountType,
            industrySegment: candidate.industrySegment,
            sourceProvenance: this.toJsonInput({
              adapter: primaryOutput.sourceName,
              retrievedAt: new Date().toISOString(),
              rawPayload: candidate.sourcePayload ?? {},
              rawSourceId: candidate.rawSourceId,
              secondaryFindings
            }),
            sourceConfidence: this.computeConfidence(candidate.sourceConfidence, secondaryFindings),
            canonicalizationKey: this.canonicalizationPolicy.deriveKey(candidate),
            status: IngestionCandidateStatus.IMPORTED,
            linkedAccountId: createdAccount.id,
            validationSummary: this.toJsonInput({ imported: true }),
            fitSummary: this.toJsonInput(evaluation.fitSummary)
          }
        });

        await this.writeCandidateEvent(run.id, "account_candidate_imported", context, {
          accountName: candidate.accountName,
          linkedAccountId: createdAccount.id
        });
      }

      const hasErrors = counters.error > 0;
      const status = hasErrors
        ? counters.imported + counters.duplicate + counters.rejected + counters.validated > 0
          ? IngestionRunStatus.PARTIALLY_COMPLETED
          : IngestionRunStatus.FAILED
        : IngestionRunStatus.COMPLETED;

      await prisma.ingestionRun.update({
        where: { id: run.id },
        data: {
          status,
          completedAt: new Date(),
          countersSummary: this.toJsonInput(counters),
          errorSummary: hasErrors ? "One or more candidate rows failed" : null
        }
      });

      await this.writeRunEvent(
        run.id,
        status === IngestionRunStatus.FAILED ? "account_ingestion_run_failed" : "account_ingestion_run_completed",
        context,
        counters
      );
    } catch (error) {
      await prisma.ingestionRun.update({
        where: { id: run.id },
        data: {
          status: IngestionRunStatus.FAILED,
          completedAt: new Date(),
          countersSummary: this.toJsonInput(counters),
          errorSummary: error instanceof Error ? error.message : "ingestion run failed"
        }
      });

      await this.writeRunEvent(run.id, "account_ingestion_run_failed", context, {
        counters,
        error: error instanceof Error ? error.message : "unknown"
      });
      throw error;
    }

    return this.getRun(run.id);
  }

  async listRuns(input: ListIngestionRunsDto) {
    const limit = typeof input.limit === "number" ? Math.min(Math.max(input.limit, 1), 200) : 100;
    return prisma.ingestionRun.findMany({
      where: {
        ...(input.clientId ? { clientId: input.clientId } : {}),
        ...(input.campaignId ? { campaignId: input.campaignId } : {}),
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
        sourceExecutions: true
      },
      orderBy: [{ createdAt: "desc" }],
      take: limit
    });
  }

  async getRun(runId: string) {
    const run = await prisma.ingestionRun.findUnique({
      where: { id: runId },
      include: {
        sourceExecutions: {
          orderBy: [{ createdAt: "asc" }]
        },
        _count: {
          select: {
            accountCandidates: true
          }
        }
      }
    });
    if (!run) {
      throw new NotFoundException("Ingestion run not found");
    }
    return run;
  }

  async listCandidates(runId: string, input: ListAccountCandidatesDto) {
    const run = await prisma.ingestionRun.findUnique({ where: { id: runId } });
    if (!run) {
      throw new NotFoundException("Ingestion run not found");
    }
    const limit = typeof input.limit === "number" ? Math.min(Math.max(input.limit, 1), 500) : 200;
    return prisma.accountCandidate.findMany({
      where: {
        ingestionRunId: runId,
        ...(input.status ? { status: input.status } : {})
      },
      include: {
        linkedAccount: true,
        sourceExecution: true
      },
      orderBy: [{ createdAt: "desc" }],
      take: limit
    });
  }

  async getCandidate(candidateId: string) {
    const candidate = await prisma.accountCandidate.findUnique({
      where: { id: candidateId },
      include: {
        ingestionRun: true,
        sourceExecution: true,
        linkedAccount: true,
        campaign: true
      }
    });
    if (!candidate) {
      throw new NotFoundException("Account candidate not found");
    }
    return candidate;
  }

  private resolvePrimaryAdapter(sourceName: string) {
    if (sourceName === this.mockPrimaryAccountSourceAdapter.sourceName) {
      return this.mockPrimaryAccountSourceAdapter;
    }
    throw new BadRequestException(`Unsupported primary source: ${sourceName}`);
  }

  private resolveSecondaryAdapters(sourceNames: string[]) {
    const adapters = [] as MockSecondaryValidationAdapter[];
    for (const sourceName of sourceNames) {
      if (sourceName === this.mockSecondaryValidationAdapter.sourceName) {
        adapters.push(this.mockSecondaryValidationAdapter);
        continue;
      }
      throw new BadRequestException(`Unsupported secondary validation source: ${sourceName}`);
    }
    return adapters;
  }

  private async startSourceExecution(input: {
    ingestionRunId: string;
    sourceType: IngestionSourceType;
    sourceName: string;
    requestPayload?: Record<string, unknown>;
  }) {
    const created = await prisma.ingestionSourceExecution.create({
      data: {
        ingestionRunId: input.ingestionRunId,
        sourceType: input.sourceType,
        sourceName: input.sourceName,
        status: IngestionRunStatus.RUNNING,
        requestPayload: this.toJsonInput(input.requestPayload),
        startedAt: new Date()
      }
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "ingestion_run",
      entityId: input.ingestionRunId,
      eventType: moduleScope("ingestion", "account_ingestion_source_started"),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        sourceExecutionId: created.id,
        sourceType: input.sourceType,
        sourceName: input.sourceName
      }
    });

    return created;
  }

  private async completeSourceExecution(
    sourceExecutionId: string,
    status: IngestionRunStatus,
    responseSummary?: Record<string, unknown>
  ) {
    const updated = await prisma.ingestionSourceExecution.update({
      where: { id: sourceExecutionId },
      data: {
        status,
        completedAt: new Date(),
        responseSummary: this.toJsonInput(responseSummary)
      }
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "ingestion_run",
      entityId: updated.ingestionRunId,
      eventType: moduleScope("ingestion", "account_ingestion_source_completed"),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        sourceExecutionId,
        sourceType: updated.sourceType,
        sourceName: updated.sourceName,
        status
      }
    });
  }

  private async writeRunEvent(
    runId: string,
    eventName:
      | "account_ingestion_run_created"
      | "account_ingestion_run_completed"
      | "account_ingestion_run_failed",
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "ingestion_run",
      entityId: runId,
      eventType: moduleScope("ingestion", eventName),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        context,
        payload
      }
    });
  }

  private async writeCandidateEvent(
    runId: string,
    eventName:
      | "account_candidate_discovered"
      | "account_candidate_validated"
      | "account_candidate_rejected"
      | "account_candidate_imported"
      | "account_candidate_deduplicated",
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "ingestion_run",
      entityId: runId,
      eventType: moduleScope("ingestion", eventName),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        context,
        payload
      }
    });
  }

  private computeConfidence(base: number | undefined, findings: SecondaryValidationOutput[]) {
    let confidence = typeof base === "number" ? base : 0.5;
    for (const finding of findings) {
      confidence += typeof finding.confidenceDelta === "number" ? finding.confidenceDelta : 0;
    }
    return Number(Math.max(0, Math.min(1, confidence)).toFixed(4));
  }

  private readObject(value: unknown): Record<string, unknown> | undefined {
    if (value && typeof value === "object") {
      return value as Record<string, unknown>;
    }
    return undefined;
  }

  private toJsonInput(value: Record<string, unknown> | undefined): Prisma.InputJsonValue | undefined {
    if (!value) {
      return undefined;
    }
    return value as Prisma.InputJsonValue;
  }
}

