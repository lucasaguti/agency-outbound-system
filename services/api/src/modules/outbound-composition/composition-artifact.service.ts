import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, prisma } from "@repo/db";

type OutboundCompositionMode =
  | "DETERMINISTIC_TEMPLATE"
  | "LLM_BOUNDED_PERSONALIZATION"
  | "LLM_HIGH_PERSONALIZATION";
type PersonalizationRichnessClass = "R0_MINIMAL" | "R1_LIGHT" | "R2_STANDARD" | "R3_PREMIUM";

@Injectable()
export class CompositionArtifactService {
  async listRuns(input: { campaignId?: string; sequenceEnrollmentId?: string; limit?: number }) {
    return prisma.outboundCompositionRun.findMany({
      where: {
        ...(input.campaignId ? { campaignId: input.campaignId } : {}),
        ...(input.sequenceEnrollmentId ? { sequenceEnrollmentId: input.sequenceEnrollmentId } : {})
      },
      include: {
        renderedArtifact: true
      },
      orderBy: [{ createdAt: "desc" }],
      take: Math.max(1, Math.min(input.limit ?? 25, 100))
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
    subjectRendered: string;
    bodyRendered: string;
    plainTextRendered?: string | null;
    personalizationRichness?: PersonalizationRichnessClass | null;
    guardrailOutcome?: string | null;
    reviewRequired?: boolean;
    compositionWarnings?: string[];
    factUsageSummary?: Record<string, unknown>;
  }) {
    const existing = await prisma.outboundCompositionRun.findFirst({
      where: {
        sequenceEnrollmentId: input.sequenceEnrollmentId,
        stepNumber: input.stepNumber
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
            : "READY_TO_SEND",
          templateId: input.templateId ?? null,
          sequencePresetId: input.sequencePresetId ?? null,
          offerProfileId: input.offerProfileId ?? null,
          clientProfileId: input.clientProfileId ?? null,
          fallbackReason: input.fallbackReason ?? null,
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
          factUsageSummary: (input.factUsageSummary ?? {}) as Prisma.InputJsonValue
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

