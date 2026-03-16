import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { OfferReadinessStatus, OfferStatus, Prisma, prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreateOfferProfileDto } from "./dto/create-offer-profile.dto";
import { CreateOfferReadinessReviewDto } from "./dto/create-offer-readiness-review.dto";

@Injectable()
export class OffersService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listOffers() {
    return prisma.offerProfile.findMany({
      orderBy: [{ createdAt: "desc" }],
      include: {
        readinessReviews: {
          orderBy: [{ createdAt: "desc" }],
          take: 1
        }
      }
    });
  }

  async getOffer(offerId: string) {
    const offer = await prisma.offerProfile.findUnique({
      where: { id: offerId },
      include: {
        readinessReviews: {
          orderBy: [{ createdAt: "desc" }]
        }
      }
    });

    if (!offer) {
      throw new NotFoundException("Offer not found");
    }

    return offer;
  }

  async createOffer(dto: CreateOfferProfileDto, context: TenantRequestContext) {
    const created = await prisma.offerProfile.create({
      data: {
        clientId: dto.clientId,
        playbookId: dto.playbookId,
        offerName: dto.offerName,
        status: dto.status ?? OfferStatus.DRAFT,
        offerType: dto.offerType,
        targetOutcome: dto.targetOutcome,
        timeframe: dto.timeframe,
        mechanism: dto.mechanism,
        differentiator: dto.differentiator,
        primaryCta: dto.primaryCta,
        primaryValueProposition: dto.primaryValueProposition,
        riskReversalTerms: dto.riskReversalTerms,
        proofPoints: this.toJsonArray(dto.proofPoints),
        pricingModelSummary: dto.pricingModelSummary,
        notes: dto.notes
      }
    });

    await this.writeOfferEvent(created.id, "offer_created", context, {
      status: created.status,
      offerName: created.offerName
    });

    return created;
  }

  async updateOffer(offerId: string, dto: Partial<CreateOfferProfileDto>, context: TenantRequestContext) {
    const existing = await prisma.offerProfile.findUnique({ where: { id: offerId } });
    if (!existing) {
      throw new NotFoundException("Offer not found");
    }

    const updated = await prisma.offerProfile.update({
      where: { id: offerId },
      data: {
        offerName: dto.offerName,
        status: dto.status,
        offerType: dto.offerType,
        targetOutcome: dto.targetOutcome,
        timeframe: dto.timeframe,
        mechanism: dto.mechanism,
        differentiator: dto.differentiator,
        primaryCta: dto.primaryCta,
        primaryValueProposition: dto.primaryValueProposition,
        riskReversalTerms: dto.riskReversalTerms,
        proofPoints: this.toJsonArray(dto.proofPoints),
        pricingModelSummary: dto.pricingModelSummary,
        notes: dto.notes
      }
    });

    await this.writeOfferEvent(updated.id, "offer_updated", context, {
      status: updated.status,
      offerName: updated.offerName
    });

    return updated;
  }

  async createReadinessReview(
    offerId: string,
    dto: CreateOfferReadinessReviewDto,
    context: TenantRequestContext
  ) {
    const offer = await prisma.offerProfile.findUnique({ where: { id: offerId } });
    if (!offer) {
      throw new NotFoundException("Offer not found");
    }

    const created = await prisma.offerReadinessReview.create({
      data: {
        offerProfileId: offerId,
        reviewStatus: dto.reviewStatus ?? OfferReadinessStatus.PENDING,
        specificOutcomePresent: dto.specificOutcomePresent ?? false,
        timeframePresent: dto.timeframePresent ?? false,
        mechanismPresent: dto.mechanismPresent ?? false,
        differentiatorPresent: dto.differentiatorPresent ?? false,
        riskReversalPresent: dto.riskReversalPresent ?? false,
        ctaLowFriction: dto.ctaLowFriction ?? false,
        reviewNotes: dto.reviewNotes,
        reviewedBy: dto.reviewedBy
      }
    });

    if (created.reviewStatus === OfferReadinessStatus.APPROVED) {
      await this.assertReadinessForApproval(created.id);
      await prisma.offerProfile.update({
        where: { id: offerId },
        data: { status: OfferStatus.APPROVED }
      });
    }

    await this.writeOfferEvent(offerId, "offer_reviewed", context, {
      reviewId: created.id,
      reviewStatus: created.reviewStatus
    });

    return created;
  }

  async updateReadinessReview(
    reviewId: string,
    dto: Partial<CreateOfferReadinessReviewDto>,
    context: TenantRequestContext
  ) {
    const existing = await prisma.offerReadinessReview.findUnique({ where: { id: reviewId } });
    if (!existing) {
      throw new NotFoundException("Offer readiness review not found");
    }

    const updated = await prisma.offerReadinessReview.update({
      where: { id: reviewId },
      data: {
        reviewStatus: dto.reviewStatus,
        specificOutcomePresent: dto.specificOutcomePresent,
        timeframePresent: dto.timeframePresent,
        mechanismPresent: dto.mechanismPresent,
        differentiatorPresent: dto.differentiatorPresent,
        riskReversalPresent: dto.riskReversalPresent,
        ctaLowFriction: dto.ctaLowFriction,
        reviewNotes: dto.reviewNotes,
        reviewedBy: dto.reviewedBy,
        reviewedAt: dto.reviewStatus ? new Date() : undefined
      }
    });

    if (updated.reviewStatus === OfferReadinessStatus.APPROVED) {
      await this.assertReadinessForApproval(updated.id);
      await prisma.offerProfile.update({
        where: { id: updated.offerProfileId },
        data: { status: OfferStatus.APPROVED }
      });
    }

    if (updated.reviewStatus === OfferReadinessStatus.REVISION_REQUIRED) {
      await prisma.offerProfile.update({
        where: { id: updated.offerProfileId },
        data: { status: OfferStatus.DRAFT }
      });
    }

    await this.writeOfferEvent(updated.offerProfileId, "offer_reviewed", context, {
      reviewId: updated.id,
      reviewStatus: updated.reviewStatus
    });

    return updated;
  }

  async approveReadinessReview(reviewId: string, context: TenantRequestContext) {
    await this.assertReadinessForApproval(reviewId);

    const approved = await prisma.offerReadinessReview.update({
      where: { id: reviewId },
      data: {
        reviewStatus: OfferReadinessStatus.APPROVED,
        reviewedAt: new Date()
      }
    });

    await prisma.offerProfile.update({
      where: { id: approved.offerProfileId },
      data: { status: OfferStatus.APPROVED }
    });

    await this.writeOfferEvent(approved.offerProfileId, "offer_approved", context, {
      reviewId: approved.id,
      reviewStatus: approved.reviewStatus
    });

    return approved;
  }

  async markReadinessRevisionRequired(reviewId: string, context: TenantRequestContext) {
    const review = await prisma.offerReadinessReview.update({
      where: { id: reviewId },
      data: {
        reviewStatus: OfferReadinessStatus.REVISION_REQUIRED,
        reviewedAt: new Date()
      }
    });

    await prisma.offerProfile.update({
      where: { id: review.offerProfileId },
      data: { status: OfferStatus.DRAFT }
    });

    await this.writeOfferEvent(review.offerProfileId, "offer_reviewed", context, {
      reviewId: review.id,
      reviewStatus: review.reviewStatus
    });

    return review;
  }

  async deleteOffer(offerId: string, context: TenantRequestContext) {
    const existing = await prisma.offerProfile.findUnique({ where: { id: offerId } });
    if (!existing) {
      throw new NotFoundException("Offer not found");
    }

    await prisma.offerProfile.delete({ where: { id: offerId } });

    await this.writeOfferEvent(offerId, "offer_deleted", context, {
      offerName: existing.offerName
    });

    return { id: offerId, deleted: true };
  }

  private async assertReadinessForApproval(reviewId: string) {
    const review = await prisma.offerReadinessReview.findUnique({ where: { id: reviewId } });
    if (!review) {
      throw new NotFoundException("Offer readiness review not found");
    }

    if (
      !review.specificOutcomePresent ||
      !review.mechanismPresent ||
      !review.differentiatorPresent ||
      !review.ctaLowFriction
    ) {
      throw new BadRequestException(
        "Offer readiness approval requires specific outcome, mechanism, differentiator, and CTA"
      );
    }
  }

  private toJsonArray(values: string[] | undefined): Prisma.InputJsonValue | undefined {
    if (values === undefined) {
      return undefined;
    }
    return values as unknown as Prisma.InputJsonValue;
  }

  private async writeOfferEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "offer",
      entityId,
      eventType: moduleScope("offers", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }
}
