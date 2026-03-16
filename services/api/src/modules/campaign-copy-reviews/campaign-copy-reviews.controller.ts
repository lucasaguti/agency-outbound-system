import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { CopyReviewStatus } from "@repo/db";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateCampaignCopyReviewDto } from "./dto/create-campaign-copy-review.dto";
import { CampaignCopyReviewsService } from "./campaign-copy-reviews.service";

@PrincipalTypes("operator")
@Roles("ADMIN")
@Controller("campaign-copy-reviews")
export class CampaignCopyReviewsController {
  constructor(private readonly campaignCopyReviewsService: CampaignCopyReviewsService) {}

  @Get()
  listCopyReviews(
    @Query("campaignId") campaignId?: string,
    @Query("reviewStatus") reviewStatus?: CopyReviewStatus
  ) {
    return this.campaignCopyReviewsService.listCopyReviews({ campaignId, reviewStatus });
  }

  @Get(":reviewId")
  getCopyReview(@Param("reviewId") reviewId: string) {
    return this.campaignCopyReviewsService.getCopyReview(reviewId);
  }

  @Post()
  createCopyReview(@Body() dto: CreateCampaignCopyReviewDto, @RequestContext() context: TenantRequestContext) {
    return this.campaignCopyReviewsService.createCopyReview(dto, context);
  }

  @Patch(":reviewId")
  updateCopyReview(
    @Param("reviewId") reviewId: string,
    @Body() dto: Partial<CreateCampaignCopyReviewDto>,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.campaignCopyReviewsService.updateCopyReview(reviewId, dto, context);
  }

  @Delete(":reviewId")
  deleteCopyReview(@Param("reviewId") reviewId: string, @RequestContext() context: TenantRequestContext) {
    return this.campaignCopyReviewsService.deleteCopyReview(reviewId, context);
  }
}
