import { Body, Controller, Get, Post } from "@nestjs/common";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CampaignEconomicsService } from "./campaign-economics.service";

@Controller("campaign-economics")
export class CampaignEconomicsController {
  constructor(private readonly campaignEconomicsService: CampaignEconomicsService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.campaignEconomicsService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.campaignEconomicsService.writePlaceholder(dto, context);
  }
}
