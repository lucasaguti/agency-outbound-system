import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { UpdateCampaignEvaluationWindowDto } from "./dto/update-campaign-evaluation-window.dto";
import { CampaignEvaluationWindowsService } from "./campaign-evaluation-windows.service";

@PrincipalTypes("operator")
@Roles("ADMIN")
@Controller("campaign-evaluation-windows")
export class CampaignEvaluationWindowsController {
  constructor(private readonly campaignEvaluationWindowsService: CampaignEvaluationWindowsService) {}

  @Get()
  listWindows() {
    return this.campaignEvaluationWindowsService.listWindows();
  }

  @Get(":campaignId")
  getWindowByCampaign(@Param("campaignId") campaignId: string) {
    return this.campaignEvaluationWindowsService.getWindowByCampaign(campaignId);
  }

  @Patch(":campaignId")
  updateWindow(
    @Param("campaignId") campaignId: string,
    @Body() dto: UpdateCampaignEvaluationWindowDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.campaignEvaluationWindowsService.updateWindow(campaignId, dto, context);
  }

  @Post(":campaignId/complete")
  completeWindow(@Param("campaignId") campaignId: string, @RequestContext() context: TenantRequestContext) {
    return this.campaignEvaluationWindowsService.completeWindow(campaignId, context);
  }

  @Post(":campaignId/override")
  overrideWindow(
    @Param("campaignId") campaignId: string,
    @Body() dto: { overrideReason: string; overriddenBy?: string },
    @RequestContext() context: TenantRequestContext
  ) {
    return this.campaignEvaluationWindowsService.overrideWindow(campaignId, dto, context);
  }
}
