import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateOfferProfileDto } from "./dto/create-offer-profile.dto";
import { CreateOfferReadinessReviewDto } from "./dto/create-offer-readiness-review.dto";
import { OffersService } from "./offers.service";

@PrincipalTypes("operator")
@Roles("ADMIN")
@Controller("offers")
export class OffersController {
  constructor(private readonly offersService: OffersService) {}

  @Get()
  listOffers() {
    return this.offersService.listOffers();
  }

  @Get(":offerId")
  getOffer(@Param("offerId") offerId: string) {
    return this.offersService.getOffer(offerId);
  }

  @Post()
  createOffer(@Body() dto: CreateOfferProfileDto, @RequestContext() context: TenantRequestContext) {
    return this.offersService.createOffer(dto, context);
  }

  @Patch(":offerId")
  updateOffer(
    @Param("offerId") offerId: string,
    @Body() dto: Partial<CreateOfferProfileDto>,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.offersService.updateOffer(offerId, dto, context);
  }

  @Post(":offerId/readiness-reviews")
  createReadinessReview(
    @Param("offerId") offerId: string,
    @Body() dto: CreateOfferReadinessReviewDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.offersService.createReadinessReview(offerId, dto, context);
  }

  @Patch("readiness-reviews/:reviewId")
  updateReadinessReview(
    @Param("reviewId") reviewId: string,
    @Body() dto: Partial<CreateOfferReadinessReviewDto>,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.offersService.updateReadinessReview(reviewId, dto, context);
  }

  @Post("readiness-reviews/:reviewId/approve")
  approveReadinessReview(@Param("reviewId") reviewId: string, @RequestContext() context: TenantRequestContext) {
    return this.offersService.approveReadinessReview(reviewId, context);
  }

  @Post("readiness-reviews/:reviewId/revision-required")
  markReadinessRevisionRequired(
    @Param("reviewId") reviewId: string,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.offersService.markReadinessRevisionRequired(reviewId, context);
  }

  @Delete(":offerId")
  deleteOffer(@Param("offerId") offerId: string, @RequestContext() context: TenantRequestContext) {
    return this.offersService.deleteOffer(offerId, context);
  }
}
