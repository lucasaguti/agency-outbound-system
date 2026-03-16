import { Body, Controller, Get, Post } from "@nestjs/common";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CampaignCopyReviewsService } from "./campaign-copy-reviews.service";

@Controller("campaign-copy-reviews")
export class CampaignCopyReviewsController {
  constructor(private readonly campaignCopyReviewsService: CampaignCopyReviewsService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.campaignCopyReviewsService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.campaignCopyReviewsService.writePlaceholder(dto, context);
  }
}
