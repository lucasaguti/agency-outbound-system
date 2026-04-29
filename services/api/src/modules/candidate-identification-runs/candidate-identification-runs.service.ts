import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { CampaignStatus, prisma, type Prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateCandidateIdentificationRunDto } from "./dto/create-candidate-identification-run.dto";

@Injectable()
export class CandidateIdentificationRunsService {
  async createRun(dto: CreateCandidateIdentificationRunDto, context: TenantRequestContext) {
    const campaign = await prisma.campaign.findUnique({
      where: { id: dto.campaignId },
      include: {
        playbook: { select: { id: true, status: true } },
        sequencePreset: { select: { id: true, status: true, stepDefinitions: true } },
        offerProfile: { select: { id: true, status: true } },
        client: { select: { id: true } }
      }
    });

    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    const hasTemplates = await prisma.template.count({
      where: {
        playbookId: campaign.playbookId,
        status: "APPROVED"
      }
    });

    const policy = await (prisma as any).candidateIdentificationPolicy.findFirst({
      where: {
        enabled: true,
        OR: [
          {
            tenantId: context.tenantId ?? null,
            clientId: campaign.clientId ?? null
          },
          {
            tenantId: context.tenantId ?? null,
            clientId: null
          },
          {
            tenantId: null,
            clientId: campaign.clientId ?? null
          },
          {
            tenantId: null,
            clientId: null
          }
        ]
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    const maxCandidatesPerRun = Math.min(Math.max(policy?.maxCandidatesPerRun ?? 10, 1), 10);
    const effectiveCandidateLimit = Math.min(Math.max(dto.requestedCandidateCount, 1), maxCandidatesPerRun);

    const run = await (prisma as any).campaignCandidateIdentificationRun.create({
      data: {
        campaignId: campaign.id,
        clientId: campaign.clientId,
        lane: dto.lane,
        status: "COMPLETED",
        playbookId: campaign.playbookId,
        sequencePresetId: campaign.sequencePresetId,
        offerProfileId: campaign.offerProfileId,
        templateCoverageSatisfied: hasTemplates > 0,
        requestedCandidateCount: dto.requestedCandidateCount,
        effectiveCandidateLimit,
        tokenBudgetLimit: dto.tokenBudgetLimit ?? policy?.maxTokenBudgetPerRun ?? null,
        reasonCodes: this.computeReasonCodes({
          campaignStatus: campaign.status,
          hasPlaybook: Boolean(campaign.playbook),
          hasSequencePreset: Boolean(campaign.sequencePreset),
          hasOfferProfile: Boolean(campaign.offerProfile),
          templateCoverageSatisfied: hasTemplates > 0
        }),
        policySnapshot: this.toJsonInput({
          resolvedPolicyId: policy?.id ?? null,
          maxCandidatesPerRun,
          maxRunsPerDay: policy?.maxRunsPerDay ?? null,
          maxTokenBudgetPerRun: policy?.maxTokenBudgetPerRun ?? null,
          maxUsdBudgetPerRun: policy?.maxUsdBudgetPerRun ? String(policy.maxUsdBudgetPerRun) : null,
          cooldownMinutesBetweenRuns: policy?.cooldownMinutesBetweenRuns ?? null
        }),
        diagnostics: this.toJsonInput({
          executionBoundary: "ISOLATED_NO_RUNTIME_WRITES",
          runtimeWriteCount: 0,
          artifactStoreWriteCount: 0,
          createdBySurface: context.requestedFromSurface ?? "unknown"
        }),
        runtimeWriteCount: 0,
        artifactStoreWriteCount: 0,
        queuedAt: new Date(),
        startedAt: new Date(),
        finishedAt: new Date(),
        createdBy: context.principalId ?? context.operatorUserId ?? "system"
      }
    });

    return this.getRun(run.id, context);
  }

  async listRuns(input: { campaignId?: string; limit?: number }, context: TenantRequestContext) {
    const limit = typeof input.limit === "number" ? Math.min(Math.max(input.limit, 1), 200) : 50;
    return (prisma as any).campaignCandidateIdentificationRun.findMany({
      where: {
        ...(input.campaignId ? { campaignId: input.campaignId } : {}),
        ...(context.scopedClientId ? { clientId: context.scopedClientId } : {})
      },
      orderBy: [{ createdAt: "desc" }],
      take: limit,
      include: {
        items: {
          orderBy: [{ rank: "asc" }],
          take: 10
        }
      }
    });
  }

  async getRun(runId: string, context: TenantRequestContext) {
    const run = await (prisma as any).campaignCandidateIdentificationRun.findUnique({
      where: { id: runId },
      include: {
        items: {
          orderBy: [{ rank: "asc" }]
        }
      }
    });
    if (!run) {
      throw new NotFoundException("Candidate identification run not found");
    }
    if (context.scopedClientId && run.clientId && run.clientId !== context.scopedClientId) {
      throw new BadRequestException("run/client scope mismatch");
    }
    return run;
  }

  private computeReasonCodes(input: {
    campaignStatus: CampaignStatus;
    hasPlaybook: boolean;
    hasSequencePreset: boolean;
    hasOfferProfile: boolean;
    templateCoverageSatisfied: boolean;
  }): string[] {
    const reasonCodes: string[] = [];
    if (input.campaignStatus !== CampaignStatus.AWAITING_LAUNCH_CHECKS) {
      reasonCodes.push("campaign_not_in_awaiting_launch_checks_state");
    }
    if (!input.hasPlaybook) {
      reasonCodes.push("playbook_missing");
    }
    if (!input.hasSequencePreset) {
      reasonCodes.push("sequence_preset_missing");
    }
    if (!input.hasOfferProfile) {
      reasonCodes.push("offer_profile_missing");
    }
    if (!input.templateCoverageSatisfied) {
      reasonCodes.push("template_coverage_missing");
    }
    return reasonCodes;
  }

  private toJsonInput(value: Record<string, unknown>): Prisma.InputJsonValue {
    return value as Prisma.InputJsonValue;
  }
}

