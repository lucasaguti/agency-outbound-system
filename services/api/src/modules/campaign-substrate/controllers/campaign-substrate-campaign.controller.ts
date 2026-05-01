import { Body, Controller, Get, Param, Patch, Post, Put, Query, Req } from "@nestjs/common";
import type { Request } from "express";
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
  createCampaign(@Body() dto: UpsertCampaignDto, @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }) {
    return this.service.createCampaign(dto, req.authContext!);
  }

  @Get(":id")
  getCampaign(@Param("id") id: string) {
    return this.service.getCampaignDetail(id);
  }

  @Patch(":id")
  updateCampaign(
    @Param("id") id: string,
    @Body() dto: Partial<UpsertCampaignDto>,
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    return this.service.updateCampaign(id, dto, req.authContext!);
  }

  @Put(":id/dispatch-schedule")
  updateDispatchSchedule(
    @Param("id") id: string,
    @Body() dto: CampaignDispatchScheduleInputDto,
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    return this.service.updateDispatchSchedule(id, dto, req.authContext!);
  }

  @Post(":id/resolve-sequence")
  resolveSequence(
    @Param("id") id: string,
    @Body() dto: { sequencePresetId: string },
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    return this.service.resolveSequence(id, dto.sequencePresetId, req.authContext!);
  }

  @Put(":id/template-assignments")
  replaceTemplateAssignments(
    @Param("id") id: string,
    @Body() dto: { assignments: CampaignTemplateAssignmentInputDto[] },
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    return this.service.replaceTemplateAssignments(id, dto.assignments, req.authContext!);
  }

  @Get(":id/substrate-snapshot")
  getSubstrateSnapshot(@Param("id") id: string) {
    return this.service.getSubstrateSnapshot(id);
  }

  @Post(":id/recompute-substrate-snapshot")
  recomputeSubstrateSnapshot(
    @Param("id") id: string,
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    return this.service.recomputeSubstrateSnapshot(id, req.authContext!);
  }
}

