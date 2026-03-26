import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { ContactCandidateStatus, LlmAssistStatus, prisma, type Prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { LLM_ASSIST_ADAPTER_TOKEN, type LlmAssistAdapter, type LlmAssistOutput } from "./adapters/llm-assist.adapter";
import { ListLlmReviewQueueDto } from "./dto/list-llm-review-queue.dto";
import { ListSendableSummaryDto } from "./dto/list-sendable-summary.dto";
import { OverrideLlmAssistDto } from "./dto/override-llm-assist.dto";
import { RunLlmAssistDto } from "./dto/run-llm-assist.dto";
import { LlmAssistGuardrailPolicy } from "./policies/llm-assist-guardrail.policy";
import { RequiredFieldSupportPolicy } from "./policies/required-field-support.policy";

@Injectable()
export class IngestionLlmAssistService {
  constructor(
    private readonly eventLedgerService: EventLedgerService,
    @Inject(LLM_ASSIST_ADAPTER_TOKEN)
    private readonly llmAssistAdapter: LlmAssistAdapter,
    private readonly requiredFieldSupportPolicy: RequiredFieldSupportPolicy,
    private readonly llmAssistGuardrailPolicy: LlmAssistGuardrailPolicy
  ) {}

  async runAccountCandidate(candidateId: string, dto: RunLlmAssistDto, context: TenantRequestContext) {
    const candidate = await prisma.accountCandidate.findUnique({ where: { id: candidateId } });
    if (!candidate) {
      throw new NotFoundException("Account candidate not found");
    }

    await this.writeEvent("account_candidate", candidateId, "llm_assist_started", context, {
      candidateId,
      dryRun: dto.dryRun ?? false
    });

    try {
      const output = await this.llmAssistAdapter.runAccountAssist({
        candidateId: candidate.id,
        accountName: candidate.accountName,
        websiteOrDomain: candidate.websiteOrDomain,
        geography: candidate.geography,
        accountType: candidate.accountType,
        industrySegment: candidate.industrySegment,
        sourceProvenance: this.readObject(candidate.sourceProvenance)
      });

      const guardrail = this.llmAssistGuardrailPolicy.evaluate({
        fitScore: output.fitScore,
        recommendationFlags: output.recommendationFlags,
        sourceProvenancePresent: Boolean(candidate.sourceProvenance)
      });

      const updated = await prisma.accountCandidate.update({
        where: { id: candidate.id },
        data: {
          llmFitScore: output.fitScore,
          llmSummary: output.summary,
          llmPersonalizationNotes: this.toJsonInput({ notes: output.personalizationNotes }),
          llmAssistStatus: guardrail.status === "COMPLETED" ? LlmAssistStatus.COMPLETED : LlmAssistStatus.REVIEW_REQUIRED,
          llmEvidenceSummary: this.toJsonInput(this.buildEvidenceSummary(output)),
          llmModelName: output.modelName,
          llmGeneratedAt: new Date()
        }
      });

      await this.writeEvent(
        "account_candidate",
        candidateId,
        guardrail.status === "COMPLETED" ? "llm_assist_completed" : "llm_assist_review_required",
        context,
        {
          candidateId,
          reason: guardrail.reason,
          fitScore: output.fitScore,
          rawOutcome: output.rawOutcome,
          providerMetadata: output.providerMetadata
        }
      );

      return updated;
    } catch (error) {
      await prisma.accountCandidate.update({
        where: { id: candidate.id },
        data: {
          llmAssistStatus: LlmAssistStatus.FAILED,
          llmEvidenceSummary: this.toJsonInput({
            error: error instanceof Error ? error.message : "unknown"
          })
        }
      });
      await this.writeEvent("account_candidate", candidateId, "llm_assist_failed", context, {
        candidateId,
        error: error instanceof Error ? error.message : "unknown"
      });
      throw error;
    }
  }

  async runContactCandidate(candidateId: string, dto: RunLlmAssistDto, context: TenantRequestContext) {
    const candidate = await prisma.contactCandidate.findUnique({ where: { id: candidateId } });
    if (!candidate) {
      throw new NotFoundException("Contact candidate not found");
    }

    await this.writeEvent("contact_candidate", candidateId, "llm_assist_started", context, {
      candidateId,
      dryRun: dto.dryRun ?? false
    });

    try {
      const output = await this.llmAssistAdapter.runContactAssist({
        candidateId: candidate.id,
        firstName: candidate.firstName,
        lastName: candidate.lastName,
        buyerRoleClassification: candidate.buyerRoleClassification,
        email: candidate.email,
        location: candidate.location,
        sourceProvenance: this.readObject(candidate.sourceProvenance)
      });

      const support = this.requiredFieldSupportPolicy.evaluateContact({
        accountId: candidate.accountId,
        geography: candidate.location,
        contactName: [candidate.firstName, candidate.lastName].filter(Boolean).join(" "),
        buyerRoleClassification: candidate.buyerRoleClassification,
        email: candidate.email,
        accountLinkConfidence: candidate.accountLinkConfidence,
        sourceProvenancePresent: Boolean(candidate.sourceProvenance),
        llmSuggestedRole: output.suggestedRoleClassification
      });

      const guardrail = this.llmAssistGuardrailPolicy.evaluate({
        fitScore: output.fitScore,
        recommendationFlags: output.recommendationFlags,
        sourceProvenancePresent: Boolean(candidate.sourceProvenance)
      });

      const llmAssistStatus =
        support.status === "SUPPORTED" && guardrail.status === "COMPLETED"
          ? LlmAssistStatus.COMPLETED
          : LlmAssistStatus.REVIEW_REQUIRED;

      const updated = await prisma.contactCandidate.update({
        where: { id: candidate.id },
        data: {
          llmRoleClassificationSuggested: output.suggestedRoleClassification,
          llmFitScore: output.fitScore,
          llmSummary: output.summary,
          llmPersonalizationNotes: this.toJsonInput({ notes: output.personalizationNotes }),
          llmAssistStatus,
          llmEvidenceSummary: this.toJsonInput(this.buildEvidenceSummary(output)),
          llmModelName: output.modelName,
          llmGeneratedAt: new Date(),
          requiredFieldSupportStatus: support.status,
          requiredFieldSupportSummary: this.toJsonInput({
            unsupportedFields: support.unsupportedFields,
            inferredOnlyFields: support.inferredOnlyFields,
            reason: support.reason
          }),
          ...(support.status !== "SUPPORTED"
            ? {
                status: ContactCandidateStatus.REVIEW_REQUIRED,
                reviewReason: support.reason ?? guardrail.reason ?? "llm_assist_review_required"
              }
            : {})
        }
      });

      await this.writeEvent(
        "contact_candidate",
        candidateId,
        llmAssistStatus === LlmAssistStatus.COMPLETED ? "llm_assist_completed" : "llm_assist_review_required",
        context,
        {
          candidateId,
          supportStatus: support.status,
          guardrailStatus: guardrail.status,
          reason: support.reason ?? guardrail.reason,
          fitScore: output.fitScore,
          rawOutcome: output.rawOutcome,
          providerMetadata: output.providerMetadata
        }
      );

      return updated;
    } catch (error) {
      await prisma.contactCandidate.update({
        where: { id: candidate.id },
        data: {
          llmAssistStatus: LlmAssistStatus.FAILED,
          llmEvidenceSummary: this.toJsonInput({
            error: error instanceof Error ? error.message : "unknown"
          })
        }
      });
      await this.writeEvent("contact_candidate", candidateId, "llm_assist_failed", context, {
        candidateId,
        error: error instanceof Error ? error.message : "unknown"
      });
      throw error;
    }
  }

  async listReviewQueue(input: ListLlmReviewQueueDto) {
    const limit = typeof input.limit === "number" ? Math.min(Math.max(input.limit, 1), 300) : 150;
    return prisma.contactCandidate.findMany({
      where: {
        llmAssistStatus: LlmAssistStatus.REVIEW_REQUIRED,
        ...(input.clientId ? { clientId: input.clientId } : {}),
        ...(input.campaignId ? { campaignId: input.campaignId } : {})
      },
      include: {
        account: true,
        campaign: true,
        contactDiscoveryRun: true,
        linkedContact: true
      },
      orderBy: [{ updatedAt: "desc" }],
      take: limit
    });
  }

  async listSendableSummary(input: ListSendableSummaryDto) {
    const limit = typeof input.limit === "number" ? Math.min(Math.max(input.limit, 1), 300) : 150;
    const contacts = await prisma.contact.findMany({
      where: {
        sendableStatus: "SENDABLE",
        ...(input.clientId ? { clientId: input.clientId } : {}),
        ...(input.campaignId
          ? {
              OR: [
                { handoffs: { some: { campaignId: input.campaignId } } },
                { sequenceEnrollments: { some: { campaignId: input.campaignId } } }
              ]
            }
          : {})
      },
      include: {
        account: true,
        client: true,
        _count: {
          select: {
            sequenceEnrollments: true,
            handoffs: true,
            threads: true
          }
        }
      },
      orderBy: [{ updatedAt: "desc" }],
      take: limit
    });

    return {
      summary: {
        totalSendable: contacts.length,
        byClient: contacts.reduce<Record<string, number>>((acc, contact) => {
          acc[contact.clientId] = (acc[contact.clientId] ?? 0) + 1;
          return acc;
        }, {})
      },
      contacts
    };
  }

  async getContactCandidateMergedView(candidateId: string) {
    const candidate = await prisma.contactCandidate.findUnique({
      where: { id: candidateId },
      include: {
        account: true,
        campaign: true,
        linkedContact: true,
        contactDiscoveryRun: true
      }
    });

    if (!candidate) {
      throw new NotFoundException("Contact candidate not found");
    }

    return {
      id: candidate.id,
      status: candidate.status,
      llmAssistStatus: candidate.llmAssistStatus,
      sourceBackedFacts: {
        firstName: candidate.firstName,
        lastName: candidate.lastName,
        buyerRoleClassification: candidate.buyerRoleClassification,
        email: candidate.email,
        location: candidate.location,
        accountId: candidate.accountId,
        sourceProvenance: candidate.sourceProvenance
      },
      inferredFields: {
        roleSuggested: candidate.llmRoleClassificationSuggested,
        fitScore: candidate.llmFitScore,
        summary: candidate.llmSummary,
        personalizationNotes: candidate.llmPersonalizationNotes,
        modelName: candidate.llmModelName,
        generatedAt: candidate.llmGeneratedAt,
        evidenceSummary: candidate.llmEvidenceSummary
      },
      supportStatus: {
        status: candidate.requiredFieldSupportStatus,
        summary: candidate.requiredFieldSupportSummary
      },
      recommendation: candidate.sendabilityRecommendation,
      reviewReasons: {
        reviewReason: candidate.reviewReason,
        rejectionReason: candidate.rejectionReason
      }
    };
  }

  async overrideContactCandidate(candidateId: string, dto: OverrideLlmAssistDto, context: TenantRequestContext) {
    const candidate = await prisma.contactCandidate.findUnique({ where: { id: candidateId } });
    if (!candidate) {
      throw new NotFoundException("Contact candidate not found");
    }
    if (candidate.llmAssistStatus !== LlmAssistStatus.REVIEW_REQUIRED) {
      throw new BadRequestException("Candidate is not in llm-assist review-required state");
    }

    if (dto.action === "approve") {
      const supported = candidate.requiredFieldSupportStatus === "SUPPORTED";
      const updated = await prisma.contactCandidate.update({
        where: { id: candidate.id },
        data: {
          llmAssistStatus: supported ? LlmAssistStatus.COMPLETED : LlmAssistStatus.REVIEW_REQUIRED,
          status: supported && candidate.status === ContactCandidateStatus.REVIEW_REQUIRED ? ContactCandidateStatus.VERIFIED : candidate.status,
          reviewReason: supported ? dto.reason ?? candidate.reviewReason : dto.reason ?? "override_approve_denied_unsupported"
        }
      });

      await this.writeEvent("contact_candidate", candidateId, "llm_assist_override_approved", context, {
        candidateId,
        supported,
        reason: updated.reviewReason
      });
      return updated;
    }

    const updated = await prisma.contactCandidate.update({
      where: { id: candidate.id },
      data: {
        llmAssistStatus: LlmAssistStatus.COMPLETED,
        status: ContactCandidateStatus.REJECTED,
        rejectionReason: dto.reason ?? "override_rejected",
        reviewReason: dto.reason ?? candidate.reviewReason
      }
    });

    await this.writeEvent("contact_candidate", candidateId, "llm_assist_override_rejected", context, {
      candidateId,
      reason: updated.rejectionReason
    });
    return updated;
  }

  private async writeEvent(
    entityType: "account_candidate" | "contact_candidate",
    entityId: string,
    eventName:
      | "llm_assist_started"
      | "llm_assist_completed"
      | "llm_assist_failed"
      | "llm_assist_review_required"
      | "llm_assist_override_approved"
      | "llm_assist_override_rejected",
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType,
      entityId,
      eventType: moduleScope("ingestion_llm_assist", eventName),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        context,
        payload
      }
    });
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

  private buildEvidenceSummary(output: LlmAssistOutput): Record<string, unknown> {
    return {
      ...(output.evidenceSummary ?? {}),
      rawOutcome: output.rawOutcome ?? null,
      providerMetadata: output.providerMetadata ?? {}
    };
  }
}

