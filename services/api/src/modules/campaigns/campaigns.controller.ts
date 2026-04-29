import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { SystemOperationsService } from "../system-operations/system-operations.service";
import { CreateCampaignDto } from "./dto/create-campaign.dto";
import { OverrideCampaignProtectedFieldsDto } from "./dto/override-campaign-protected-fields.dto";
import { UpdateCampaignDto } from "./dto/update-campaign.dto";
import { CampaignsService } from "./campaigns.service";

@TenantScoped()
@PrincipalTypes("operator")
@Roles("ADMIN")
@Controller("campaigns")
export class CampaignsController {
  constructor(
    private readonly campaignsService: CampaignsService,
    private readonly systemOperationsService: SystemOperationsService
  ) {}

  @Get()
  listCampaigns() {
    return this.campaignsService.listCampaigns();
  }

  @Get(":campaignId")
  getCampaign(@Param("campaignId") campaignId: string) {
    return this.campaignsService.getCampaign(campaignId);
  }

  @Post()
  createCampaign(@Body() dto: CreateCampaignDto, @RequestContext() context: TenantRequestContext) {
    return this.campaignsService.createCampaign(dto, context);
  }

  @Patch(":campaignId")
  updateCampaign(
    @Param("campaignId") campaignId: string,
    @Body() dto: UpdateCampaignDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.campaignsService.updateCampaign(campaignId, dto, context);
  }

  @Post(":campaignId/awaiting-launch-checks")
  moveToAwaitingLaunchChecks(
    @Param("campaignId") campaignId: string,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.campaignsService.moveToAwaitingLaunchChecks(campaignId, context);
  }

  @Post(":campaignId/launch-checks")
  runLaunchChecks(@Param("campaignId") campaignId: string) {
    return this.campaignsService.runLaunchChecks(campaignId);
  }

  @Post(":campaignId/materialize-leads")
  materializeLeadsNow(
    @Param("campaignId") campaignId: string,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.campaignsService.materializeLeadsNow(campaignId, context);
  }

  @Get(":campaignId/materialization-summary")
  getMaterializationSummary(@Param("campaignId") campaignId: string) {
    return this.campaignsService.getMaterializationSummary(campaignId);
  }

  @Post(":campaignId/approve")
  async approveCampaign(@Param("campaignId") campaignId: string, @RequestContext() context: TenantRequestContext) {
    await this.systemOperationsService.assertPreflightGate({
      context,
      actionKey: "campaign.approve",
      entityId: campaignId,
      warnHandling: "allow"
    });
    return this.campaignsService.approveCampaign(campaignId, context);
  }

  @Post(":campaignId/activate")
  async activateCampaign(@Param("campaignId") campaignId: string, @RequestContext() context: TenantRequestContext) {
    await this.systemOperationsService.assertPreflightGate({
      context,
      actionKey: "campaign.activate",
      entityId: campaignId,
      warnHandling: "allow"
    });
    return this.campaignsService.activateCampaign(campaignId, context);
  }

  @Post(":campaignId/pause")
  pauseCampaign(@Param("campaignId") campaignId: string, @RequestContext() context: TenantRequestContext) {
    return this.campaignsService.pauseCampaign(campaignId, context);
  }

  @Post(":campaignId/complete")
  completeCampaign(@Param("campaignId") campaignId: string, @RequestContext() context: TenantRequestContext) {
    return this.campaignsService.completeCampaign(campaignId, context);
  }

  @Post(":campaignId/protected-fields-override")
  overrideProtectedFields(
    @Param("campaignId") campaignId: string,
    @Body() dto: OverrideCampaignProtectedFieldsDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.campaignsService.overrideProtectedFields(campaignId, dto, context);
  }

  @Delete(":campaignId")
  deleteCampaign(@Param("campaignId") campaignId: string, @RequestContext() context: TenantRequestContext) {
    return this.campaignsService.deleteCampaign(campaignId, context);
  }
}
