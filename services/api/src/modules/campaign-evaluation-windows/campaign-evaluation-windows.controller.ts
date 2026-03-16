import { Body, Controller, Get, Post } from "@nestjs/common";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CampaignEvaluationWindowsService } from "./campaign-evaluation-windows.service";

@Controller("campaign-evaluation-windows")
export class CampaignEvaluationWindowsController {
  constructor(private readonly campaignEvaluationWindowsService: CampaignEvaluationWindowsService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.campaignEvaluationWindowsService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.campaignEvaluationWindowsService.writePlaceholder(dto, context);
  }
}
