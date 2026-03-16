import { Injectable, NotFoundException } from "@nestjs/common";
import { CopyReviewStatus, prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreateCampaignCopyReviewDto } from "./dto/create-campaign-copy-review.dto";

@Injectable()
export class CampaignCopyReviewsService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listCopyReviews(filter?: { campaignId?: string; reviewStatus?: CopyReviewStatus }) {
    return prisma.campaignCopyReview.findMany({
      where: {
        campaignId: filter?.campaignId,
        reviewStatus: filter?.reviewStatus
      },
      orderBy: [{ createdAt: "desc" }]
    });
  }

  async getCopyReview(reviewId: string) {
    const review = await prisma.campaignCopyReview.findUnique({ where: { id: reviewId } });
    if (!review) {
      throw new NotFoundException("Campaign copy review not found");
    }
    return review;
  }

  async createCopyReview(dto: CreateCampaignCopyReviewDto, context: TenantRequestContext) {
    const created = await prisma.campaignCopyReview.create({
      data: {
        campaignId: dto.campaignId,
        templateId: dto.templateId,
        reviewStatus: dto.reviewStatus,
        wordCount: dto.wordCount,
        subjectLowercaseFlag: dto.subjectLowercaseFlag,
        singleIdeaFlag: dto.singleIdeaFlag,
        questionCtaFlag: dto.questionCtaFlag,
        genericOpeningFlag: dto.genericOpeningFlag,
        multiValuePropFlag: dto.multiValuePropFlag,
        lengthWarningFlag: dto.lengthWarningFlag,
        notes: dto.notes,
        reviewedBy: dto.reviewedBy,
        reviewedAt: new Date()
      }
    });

    await this.writeReviewEvent(created.id, "copy_review_created", context, {
      campaignId: created.campaignId,
      reviewStatus: created.reviewStatus
    });

    return created;
  }

  async updateCopyReview(
    reviewId: string,
    dto: Partial<CreateCampaignCopyReviewDto>,
    context: TenantRequestContext
  ) {
    const existing = await prisma.campaignCopyReview.findUnique({ where: { id: reviewId } });
    if (!existing) {
      throw new NotFoundException("Campaign copy review not found");
    }

    const updated = await prisma.campaignCopyReview.update({
      where: { id: reviewId },
      data: {
        templateId: dto.templateId,
        reviewStatus: dto.reviewStatus,
        wordCount: dto.wordCount,
        subjectLowercaseFlag: dto.subjectLowercaseFlag,
        singleIdeaFlag: dto.singleIdeaFlag,
        questionCtaFlag: dto.questionCtaFlag,
        genericOpeningFlag: dto.genericOpeningFlag,
        multiValuePropFlag: dto.multiValuePropFlag,
        lengthWarningFlag: dto.lengthWarningFlag,
        notes: dto.notes,
        reviewedBy: dto.reviewedBy,
        reviewedAt: dto.reviewStatus ? new Date() : undefined
      }
    });

    await this.writeReviewEvent(updated.id, "copy_review_updated", context, {
      campaignId: updated.campaignId,
      reviewStatus: updated.reviewStatus
    });

    return updated;
  }

  async deleteCopyReview(reviewId: string, context: TenantRequestContext) {
    const existing = await prisma.campaignCopyReview.findUnique({ where: { id: reviewId } });
    if (!existing) {
      throw new NotFoundException("Campaign copy review not found");
    }

    await prisma.campaignCopyReview.delete({ where: { id: reviewId } });

    await this.writeReviewEvent(reviewId, "copy_review_deleted", context, {
      campaignId: existing.campaignId
    });

    return {
      id: reviewId,
      deleted: true
    };
  }

  private async writeReviewEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "campaign-copy-review",
      entityId,
      eventType: moduleScope("campaign-copy-reviews", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }
}
