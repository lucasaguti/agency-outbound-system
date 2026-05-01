import { Body, Controller, Get, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { CampaignDispatchScheduleInputDto, CampaignTemplateAssignmentInputDto, UpsertCampaignDto } from "../dto/campaign.dto";
import { CampaignSubstrateCampaignService } from "../services/campaign-substrate-campaign.service";

@Controller("campaigns")
export class CampaignSubstrateCampaignController {
  constructor(private readonly service: CampaignSubstrateCampaignService) {}

  @Get("dashboard")
  getDashboard() {
    return this.service.getDashboard();
  }

  @Get()
  listCampaigns(@Query("status") status?: string, @Query("q") q?: string, @Query("page") page?: string) {
    return this.service.listCampaigns({ status, q, page: page ? Number(page) : undefined });
  }

  @Post()
  createCampaign(@Body() dto: UpsertCampaignDto) {
    return this.service.createCampaign(dto);
  }

  @Get(":id")
  getCampaign(@Param("id") id: string) {
    return this.service.getCampaignDetail(id);
  }

  @Patch(":id")
  updateCampaign(@Param("id") id: string, @Body() dto: Partial<UpsertCampaignDto>) {
    return this.service.updateCampaign(id, dto);
  }

  @Put(":id/dispatch-schedule")
  updateDispatchSchedule(@Param("id") id: string, @Body() dto: CampaignDispatchScheduleInputDto) {
    return this.service.updateDispatchSchedule(id, dto);
  }

  @Post(":id/resolve-sequence")
  resolveSequence(@Param("id") id: string, @Body() dto: { sequencePresetId: string }) {
    return this.service.resolveSequence(id, dto.sequencePresetId);
  }

  @Put(":id/template-assignments")
  replaceTemplateAssignments(@Param("id") id: string, @Body() dto: { assignments: CampaignTemplateAssignmentInputDto[] }) {
    return this.service.replaceTemplateAssignments(id, dto.assignments);
  }

  @Get(":id/substrate-snapshot")
  getSubstrateSnapshot(@Param("id") id: string) {
    return this.service.getSubstrateSnapshot(id);
  }

  @Post(":id/recompute-substrate-snapshot")
  recomputeSubstrateSnapshot(@Param("id") id: string) {
    return this.service.recomputeSubstrateSnapshot(id);
  }
}

