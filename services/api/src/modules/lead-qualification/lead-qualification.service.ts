import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ContactSendableStatus, QualificationResult, prisma, type Prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreateLeadQualificationDto } from "./dto/create-lead-qualification.dto";
import { ReviewLeadQualificationDto } from "./dto/review-lead-qualification.dto";

@Injectable()
export class LeadQualificationService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listQualificationRecords(input?: {
    result?: QualificationResult;
    campaignId?: string;
    clientId?: string;
    buyerRole?: string;
    q?: string;
    limit?: number;
  }) {
    const limit = typeof input?.limit === "number" ? Math.min(Math.max(input.limit, 1), 200) : 100;
    return prisma.leadQualificationRecord.findMany({
      where: {
        ...(input?.result ? { qualificationResult: input.result } : {}),
        ...(input?.campaignId ? { campaignId: input.campaignId } : {}),
        ...(input?.clientId ? { campaign: { clientId: input.clientId } } : {}),
        ...(input?.buyerRole ? { contact: { buyerRoleClassification: input.buyerRole } } : {}),
        ...(input?.q
          ? {
              OR: [
                { reviewReason: { contains: input.q, mode: "insensitive" } },
                { manualReviewReason: { contains: input.q, mode: "insensitive" } },
                { autoApprovalReason: { contains: input.q, mode: "insensitive" } },
                { contact: { firstName: { contains: input.q, mode: "insensitive" } } },
                { contact: { lastName: { contains: input.q, mode: "insensitive" } } },
                { contact: { email: { contains: input.q, mode: "insensitive" } } }
              ]
            }
          : {})
      },
      include: {
        contact: {
          include: {
            account: true
          }
        },
        campaign: true
      },
      orderBy: [{ createdAt: "desc" }]
      ,
      take: limit
    });
  }

  async getQualificationRecord(recordId: string) {
    const record = await prisma.leadQualificationRecord.findUnique({ where: { id: recordId } });
    if (!record) {
      throw new NotFoundException("Qualification record not found");
    }
    return record;
  }

  async evaluateLead(dto: CreateLeadQualificationDto, context: TenantRequestContext) {
    const [campaign, contact] = await Promise.all([
      prisma.campaign.findUnique({ where: { id: dto.campaignId } }),
      prisma.contact.findUnique({ where: { id: dto.contactId } })
    ]);

    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }
    if (!contact) {
      throw new NotFoundException("Contact not found");
    }

    if (contact.sendableStatus !== ContactSendableStatus.SENDABLE) {
      throw new BadRequestException("Contact must be SENDABLE before qualification");
    }

    const icpDefinition =
      dto.icpDefinition ??
      (typeof campaign.icpDefinition === "object" && campaign.icpDefinition !== null
        ? (campaign.icpDefinition as Record<string, unknown>)
        : {});

    const guardrail = this.evaluateIcpGuardrail(icpDefinition as Record<string, unknown>);
    if (!guardrail.valid) {
      throw new BadRequestException(`ICP guardrail failed: ${guardrail.reason}`);
    }

    const confidence = dto.confidenceScore ?? contact.confidenceScore ?? 0;
    const hasWeakProvenance = !dto.sourceProvenance && !contact.sourceProvenance;
    const isBorderline = confidence < 0.7 || hasWeakProvenance;

    const qualificationResult = isBorderline ? QualificationResult.REVIEW_REQUIRED : QualificationResult.APPROVED;

    const record = await prisma.leadQualificationRecord.create({
      data: {
        campaignId: dto.campaignId,
        contactId: dto.contactId,
        qualificationResult,
        icpMatchFlags: this.toJsonInput({
          geographyMatch: true,
          buyerRoleMatch: true,
          accountTypeMatch: true,
          narrowingFactorsPresent: true,
          confidence
        }),
        suppressionFlags: this.toJsonInput({
          contactSendableStatus: contact.sendableStatus
        }),
        reviewReason: isBorderline ? "Borderline confidence or weak provenance" : null,
        icpSpecificityScore: 1,
        offerFitScore: confidence,
        personalizationReadinessScore: confidence,
        autoApprovalReason: qualificationResult === QualificationResult.APPROVED ? "Thresholds met" : null,
        manualReviewReason:
          qualificationResult === QualificationResult.REVIEW_REQUIRED
            ? "Route to manual review because thresholds not met"
            : null
      }
    });

    await this.writeQualificationEvent(record.id, qualificationResult, context, {
      campaignId: dto.campaignId,
      contactId: dto.contactId,
      confidence
    });

    return record;
  }

  async getReviewQueue(input?: { campaignId?: string; clientId?: string }) {
    return prisma.leadQualificationRecord.findMany({
      where: {
        qualificationResult: QualificationResult.REVIEW_REQUIRED,
        ...(input?.campaignId ? { campaignId: input.campaignId } : {}),
        ...(input?.clientId ? { campaign: { clientId: input.clientId } } : {})
      },
      include: {
        contact: {
          include: {
            account: true
          }
        },
        campaign: true
      },
      orderBy: [{ createdAt: "asc" }]
    });
  }

  async reviewQualification(recordId: string, dto: ReviewLeadQualificationDto, context: TenantRequestContext) {
    const existing = await prisma.leadQualificationRecord.findUnique({ where: { id: recordId } });
    if (!existing) {
      throw new NotFoundException("Qualification record not found");
    }

    const updated = await prisma.leadQualificationRecord.update({
      where: { id: recordId },
      data: {
        qualificationResult: dto.qualificationResult,
        reviewReason: dto.reviewReason ?? existing.reviewReason,
        reviewedAt: new Date(),
        reviewedBy: context.principalId ?? context.operatorUserId ?? "system"
      }
    });

    await this.writeQualificationEvent(updated.id, updated.qualificationResult, context, {
      reviewReason: updated.reviewReason
    });

    return updated;
  }

  private evaluateIcpGuardrail(icpDefinition: Record<string, unknown>): { valid: boolean; reason?: string } {
    const geographies = this.readStringArray(icpDefinition["geographies"]);
    const buyerRoles = this.readStringArray(icpDefinition["buyerRoles"]);
    const accountTypes = this.readStringArray(icpDefinition["accountTypes"]);
    const industries = this.readStringArray(icpDefinition["industries"]);
    const technologies = this.readStringArray(icpDefinition["technologies"]);
    const excludedKeywords = this.readStringArray(icpDefinition["excludedKeywords"]);

    if (!geographies.length) {
      return { valid: false, reason: "geography required" };
    }
    if (!buyerRoles.length) {
      return { valid: false, reason: "buyer role required" };
    }
    if (!accountTypes.length) {
      return { valid: false, reason: "account type required" };
    }

    const narrowingFactorCount = [industries, technologies, excludedKeywords].filter((v) => v.length > 0).length;
    if (narrowingFactorCount < 1) {
      return { valid: false, reason: "at least one narrowing factor required" };
    }

    return { valid: true };
  }

  private readStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) {
      return [];
    }
    return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  }

  private async writeQualificationEvent(
    entityId: string,
    result: QualificationResult,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    const action =
      result === QualificationResult.APPROVED
        ? "qualification_approved"
        : result === QualificationResult.REJECTED
          ? "qualification_rejected"
          : "qualification_review_required";

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "lead_qualification",
      entityId,
      eventType: moduleScope("lead-qualification", action),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        context,
        payload
      }
    });
  }

  private toJsonInput(value: Record<string, unknown>): Prisma.InputJsonValue {
    return value as Prisma.InputJsonValue;
  }
}

