import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, prisma } from "@repo/db";

type OutboundCompositionMode =
  | "DETERMINISTIC_TEMPLATE"
  | "LLM_BOUNDED_PERSONALIZATION"
  | "LLM_HIGH_PERSONALIZATION";
type PersonalizationRichnessClass = "R0_MINIMAL" | "R1_LIGHT" | "R2_STANDARD" | "R3_PREMIUM";

@Injectable()
export class CompositionArtifactService {
  private normalizeRiskFlags(input?: string[] | null): string[] {
    if (!Array.isArray(input)) {
      return [];
    }
    return [...new Set(input.map((entry) => String(entry).trim()).filter((entry) => entry.length > 0))];
  }

  private assertApprovalReason(reason: string | undefined | null): string {
    const value = typeof reason === "string" ? reason.trim() : "";
    if (!value) {
      throw new Error("approval_reason_required");
    }
    return value;
  }

  private assertHashBound(run: {
    promptSnapshotHash: string | null;
    preExecutionStatus: string;
    approvalRequired: boolean;
  }, currentPromptSnapshotHash: string) {
    if (!run.promptSnapshotHash) {
      return;
    }

    if (run.promptSnapshotHash !== currentPromptSnapshotHash && run.preExecutionStatus === "APPROVED_FOR_EXECUTION") {
      throw new Error("approval_invalidated_prompt_hash_changed");
    }
  }

  async createDraftPromptRun(input: {
    runId: string;
    promptSnapshotHash: string;
    approvalRequired: boolean;
    riskTriggerFlags?: string[];
  }) {
    return prisma.outboundCompositionRun.update({
      where: { id: input.runId },
      data: {
        preExecutionStatus: "DRAFT_PROMPT",
        promptSnapshotHash: input.promptSnapshotHash,
        approvalRequired: input.approvalRequired,
        riskTriggerFlags: this.normalizeRiskFlags(input.riskTriggerFlags) as Prisma.InputJsonValue,
        approvedBy: null,
        approvedAt: null,
        approvalReason: null
      }
    });
  }

  async markRunApprovedForExecution(input: {
    runId: string;
    approvedBy: string;
    approvalReason: string;
    currentPromptSnapshotHash: string;
  }) {
    const run = await prisma.outboundCompositionRun.findUnique({
      where: { id: input.runId },
      select: {
        id: true,
        preExecutionStatus: true,
        approvalRequired: true,
        promptSnapshotHash: true
      }
    });

    if (!run) {
      throw new NotFoundException("Outbound composition run not found");
    }

    this.assertHashBound(run, input.currentPromptSnapshotHash);

    if (run.preExecutionStatus === "REJECTED_PRE_EXECUTION") {
      throw new Error("rejected_run_cannot_be_approved_without_reset");
    }

    return prisma.outboundCompositionRun.update({
      where: { id: input.runId },
      data: {
        preExecutionStatus: "APPROVED_FOR_EXECUTION",
        approvedBy: input.approvedBy,
        approvedAt: new Date(),
        approvalReason: this.assertApprovalReason(input.approvalReason),
        promptSnapshotHash: input.currentPromptSnapshotHash
      }
    });
  }

  async markRunRejectedPreExecution(input: {
    runId: string;
    rejectedBy: string;
    approvalReason: string;
    currentPromptSnapshotHash: string;
  }) {
    const run = await prisma.outboundCompositionRun.findUnique({
      where: { id: input.runId },
      select: {
        id: true,
        preExecutionStatus: true,
        approvalRequired: true,
        promptSnapshotHash: true
      }
    });

    if (!run) {
      throw new NotFoundException("Outbound composition run not found");
    }

    this.assertHashBound(run, input.currentPromptSnapshotHash);

    return prisma.outboundCompositionRun.update({
      where: { id: input.runId },
      data: {
        preExecutionStatus: "REJECTED_PRE_EXECUTION",
        approvedBy: input.rejectedBy,
        approvedAt: new Date(),
        approvalReason: this.assertApprovalReason(input.approvalReason),
        promptSnapshotHash: input.currentPromptSnapshotHash
      }
    });
  }

  async markRunExecuted(input: { runId: string; currentPromptSnapshotHash: string }) {
    const run = await prisma.outboundCompositionRun.findUnique({
      where: { id: input.runId },
      select: {
        id: true,
        preExecutionStatus: true,
        approvalRequired: true,
        promptSnapshotHash: true
      }
    });

    if (!run) {
      throw new NotFoundException("Outbound composition run not found");
    }

    this.assertHashBound(run, input.currentPromptSnapshotHash);

    if (run.preExecutionStatus === "REJECTED_PRE_EXECUTION") {
      throw new Error("rejected_run_cannot_execute");
    }

    if (run.approvalRequired && run.preExecutionStatus !== "APPROVED_FOR_EXECUTION") {
      throw new Error("approval_required_before_execution");
    }

    return prisma.outboundCompositionRun.update({
      where: { id: input.runId },
      data: {
        preExecutionStatus: "EXECUTED",
        promptSnapshotHash: input.currentPromptSnapshotHash
      }
    });
  }

  async findReusableArtifactByFingerprint(input: { sequenceEnrollmentId: string; stepNumber: number; factsHash: string }) {
    const run = await prisma.outboundCompositionRun.findFirst({
      where: {
        sequenceEnrollmentId: input.sequenceEnrollmentId,
        stepNumber: input.stepNumber,
        factsHash: input.factsHash,
        status: {
          in: ["READY_TO_SEND", "FALLBACK_READY"]
        }
      },
      include: {
        renderedArtifact: true
      },
      orderBy: [{ createdAt: "desc" }]
    });

    if (!run?.renderedArtifact) {
      return null;
    }

    return {
      run,
      artifact: run.renderedArtifact,
      reused: true
    };
  }

  async listRuns(input: {
    campaignId?: string;
    sequenceEnrollmentId?: string;
    status?: string;
    compositionMode?: string;
    providerName?: string;
    fallbackUsed?: boolean;
    reviewRequired?: boolean;
    createdFrom?: string;
    createdTo?: string;
    limit?: number;
  }) {
    const createdAtFilter: Prisma.DateTimeFilter | undefined =
      input.createdFrom || input.createdTo
        ? {
            ...(input.createdFrom ? { gte: new Date(input.createdFrom) } : {}),
            ...(input.createdTo ? { lte: new Date(input.createdTo) } : {})
          }
        : undefined;

    return prisma.outboundCompositionRun.findMany({
      where: {
        ...(input.campaignId ? { campaignId: input.campaignId } : {}),
        ...(input.sequenceEnrollmentId ? { sequenceEnrollmentId: input.sequenceEnrollmentId } : {}),
        ...(input.status ? { status: input.status as never } : {}),
        ...(input.compositionMode ? { compositionMode: input.compositionMode as never } : {}),
        ...(input.providerName ? { providerName: input.providerName } : {}),
        ...(typeof input.fallbackUsed === "boolean"
          ? input.fallbackUsed
            ? { fallbackReason: { not: null } }
            : { fallbackReason: null }
          : {}),
        ...(input.reviewRequired ? { status: "REVIEW_REQUIRED" } : {}),
        ...(createdAtFilter ? { createdAt: createdAtFilter } : {})
      },
      include: {
        renderedArtifact: true
      },
      orderBy: [{ createdAt: "desc" }],
      take: Math.max(1, Math.min(input.limit ?? 25, 100))
    });
  }

  async listRunHistory(runId: string, limit = 20) {
    const run = await prisma.outboundCompositionRun.findUnique({
      where: { id: runId },
      select: {
        sequenceEnrollmentId: true,
        stepNumber: true
      }
    });

    if (!run) {
      throw new NotFoundException("Outbound composition run not found");
    }

    return prisma.outboundCompositionRun.findMany({
      where: {
        sequenceEnrollmentId: run.sequenceEnrollmentId,
        stepNumber: run.stepNumber
      },
      include: {
        renderedArtifact: true
      },
      orderBy: [{ createdAt: "desc" }],
      take: Math.max(1, Math.min(limit, 50))
    });
  }

  async getRun(runId: string) {
    const run = await prisma.outboundCompositionRun.findUnique({
      where: { id: runId },
      include: {
        renderedArtifact: true,
        campaign: {
          select: {
            id: true,
            clientId: true
          }
        }
      }
    });

    if (!run) {
      throw new NotFoundException("Outbound composition run not found");
    }

    return run;
  }

  async ensureArtifactForStep(input: {
    campaignId: string;
    sequenceEnrollmentId: string;
    contactId: string;
    accountId?: string | null;
    stepNumber: number;
    mode: OutboundCompositionMode;
    templateId?: string | null;
    sequencePresetId?: string | null;
    offerProfileId?: string | null;
    clientProfileId?: string | null;
    fallbackReason?: string | null;
    factsHash?: string | null;
    promptVersion?: string | null;
    schemaVersion?: string | null;
    providerName?: string | null;
    providerModel?: string | null;
    reviewReason?: string | null;
    blockedClaims?: string[];
    suppressedFacts?: string[];
    subjectRendered: string;
    bodyRendered: string;
    plainTextRendered?: string | null;
    personalizationRichness?: PersonalizationRichnessClass | null;
    guardrailOutcome?: string | null;
    reviewRequired?: boolean;
    compositionWarnings?: string[];
    factUsageSummary?: Record<string, unknown>;
    tokenUsagePrompt?: number | null;
    tokenUsageCompletion?: number | null;
    latencyMs?: number | null;
    promptSnapshotHash?: string | null;
    preExecutionStatus?: "DRAFT_PROMPT" | "APPROVED_FOR_EXECUTION" | "REJECTED_PRE_EXECUTION" | "EXECUTED";
    approvedBy?: string | null;
    approvedAt?: Date | null;
    approvalReason?: string | null;
    riskTriggerFlags?: string[];
    approvalRequired?: boolean;
  }) {
    const existing = await prisma.outboundCompositionRun.findFirst({
      where: {
        sequenceEnrollmentId: input.sequenceEnrollmentId,
        stepNumber: input.stepNumber,
        ...(input.factsHash
          ? {
              factsHash: input.factsHash,
              status: {
                in: ["READY_TO_SEND", "FALLBACK_READY"]
              }
            }
          : {})
      },
      include: {
        renderedArtifact: true
      },
      orderBy: [{ createdAt: "desc" }]
    });

    if (existing?.renderedArtifact) {
      return {
        run: existing,
        artifact: existing.renderedArtifact,
        reused: true
      };
    }

    const created = await prisma.$transaction(async (tx) => {
      const run = await tx.outboundCompositionRun.create({
        data: {
          campaignId: input.campaignId,
          sequenceEnrollmentId: input.sequenceEnrollmentId,
          contactId: input.contactId,
          accountId: input.accountId ?? null,
          stepNumber: input.stepNumber,
          compositionMode: input.mode,
          status: input.reviewRequired
            ? "REVIEW_REQUIRED"
            : input.fallbackReason
              ? "FALLBACK_READY"
              : "READY_TO_SEND",
          templateId: input.templateId ?? null,
          sequencePresetId: input.sequencePresetId ?? null,
          offerProfileId: input.offerProfileId ?? null,
          clientProfileId: input.clientProfileId ?? null,
          promptVersion: input.promptVersion ?? null,
          schemaVersion: input.schemaVersion ?? null,
          preExecutionStatus: input.preExecutionStatus ?? "EXECUTED",
          promptSnapshotHash: input.promptSnapshotHash ?? null,
          approvedBy: input.approvedBy ?? null,
          approvedAt: input.approvedAt ?? null,
          approvalReason: input.approvalReason ?? null,
          riskTriggerFlags: this.normalizeRiskFlags(input.riskTriggerFlags) as Prisma.InputJsonValue,
          approvalRequired: Boolean(input.approvalRequired),
          providerName: input.providerName ?? null,
          providerModel: input.providerModel ?? null,
          reviewReason: input.reviewReason ?? null,
          blockedClaims: (input.blockedClaims ?? []) as Prisma.InputJsonValue,
          suppressedFacts: (input.suppressedFacts ?? []) as Prisma.InputJsonValue,
          fallbackReason: input.fallbackReason ?? null,
          factsHash: input.factsHash ?? null,
          completedAt: new Date()
        }
      });

      const artifact = await tx.renderedOutboundArtifact.create({
        data: {
          sourceRunId: run.id,
          subjectRendered: input.subjectRendered,
          bodyRendered: input.bodyRendered,
          plainTextRendered: input.plainTextRendered ?? null,
          personalizationRichness: input.personalizationRichness ?? null,
          guardrailOutcome: input.guardrailOutcome ?? null,
          reviewRequired: input.reviewRequired ?? false,
          compositionWarnings: (input.compositionWarnings ?? []) as Prisma.InputJsonValue,
          factUsageSummary: (input.factUsageSummary ?? {}) as Prisma.InputJsonValue,
          tokenUsagePrompt: input.tokenUsagePrompt ?? null,
          tokenUsageCompletion: input.tokenUsageCompletion ?? null,
          latencyMs: input.latencyMs ?? null
        }
      });

      return { run, artifact };
    });

    return {
      ...created,
      reused: false
    };
  }
}

