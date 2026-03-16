import { Body, Controller, Get, Post } from "@nestjs/common";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CampaignsService } from "./campaigns.service";

@Controller("campaigns")
export class CampaignsController {
  constructor(private readonly campaignsService: CampaignsService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.campaignsService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.campaignsService.writePlaceholder(dto, context);
  }
}
