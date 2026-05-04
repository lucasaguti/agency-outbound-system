import { Body, Controller, ForbiddenException, Get, Param, Patch, Post, Put, Query, Req } from "@nestjs/common";
import type { Request } from "express";
import { CampaignDispatchScheduleInputDto, CampaignTemplateAssignmentInputDto, UpsertCampaignDto } from "../dto/campaign.dto";
import { CampaignSubstrateCampaignService } from "../services/campaign-substrate-campaign.service";
import { CampaignWorkspaceService } from "../services/campaign-workspace.service";
import { CampaignLaneInputService } from "../services/campaign-lane-input.service";
import { CampaignReadinessSnapshotService } from "../services/campaign-readiness-snapshot.service";
import { CampaignLaunchService } from "../services/campaign-launch.service";
import { CampaignLaunchAuditService } from "../services/campaign-launch-audit.service";
import { LaunchPopulationOrchestrationService } from "../services/launch-population-orchestration.service";
import { CampaignPipelineStatusService } from "../services/campaign-pipeline-status.service";
import { CampaignPauseService } from "../services/campaign-pause.service";
import { ReplenishmentApiService } from "../services/replenishment-api.service";

@Controller("campaigns")
export class CampaignSubstrateCampaignController {
  constructor(
    private readonly service: CampaignSubstrateCampaignService,
    private readonly workspaceService: CampaignWorkspaceService,
    private readonly laneInputService: CampaignLaneInputService,
    private readonly readinessSnapshotService: CampaignReadinessSnapshotService,
    private readonly launchService: CampaignLaunchService,
    private readonly launchAuditService: CampaignLaunchAuditService,
    private readonly launchPopulationOrchestrationService: LaunchPopulationOrchestrationService,
    private readonly pipelineStatusService: CampaignPipelineStatusService,
    private readonly pauseService: CampaignPauseService,
    private readonly replenishmentApiService: ReplenishmentApiService
  ) {}

  private assertAdmin(req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }) {
    if (!req.authContext?.userId || req.authContext.role !== "ADMIN") {
      throw new ForbiddenException("admin_access_required");
    }
  }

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

  @Get(":id/workspace")
  getWorkspace(@Param("id") id: string) {
    return this.workspaceService.getWorkspacePayload(id);
  }

  @Patch(":id/basics")
  updateBasics(
    @Param("id") id: string,
    @Body() dto: { name?: string; laneMode?: "A" | "B" | "DUAL"; timezone?: string; dispatchDays?: string[]; dailyDispatchTarget?: number },
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    return this.workspaceService.updateBasics(id, dto, req.authContext!);
  }

  @Patch(":id/components")
  updateComponents(
    @Param("id") id: string,
    @Body()
    dto: {
      playbookId?: string;
      offerId?: string;
      sequencePresetId?: string;
      sequenceId?: string;
      geographicCoverageId?: string;
      sendingIdentityId?: string;
      templateAssignments?: Array<{ templateId: string; sequenceStepId?: string; orderIndex: number }>;
    },
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    return this.workspaceService.updateComponents(id, dto, req.authContext!);
  }

  @Patch(":id/lane-inputs")
  async updateLaneInputs(
    @Param("id") id: string,
    @Body()
    dto: {
      csvUpload?: { storageKey: string; originalFilename: string; rowCount?: number; parseStatus?: string; parseNotes?: string };
      discoveryConfig?: {
        industryKeywords?: string;
        roleKeywords?: string;
        companySizeMin?: number;
        companySizeMax?: number;
        websiteSignals?: string;
        geographyModeSnapshot: string;
        discoveryNotes?: string;
      };
    },
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    if (dto.csvUpload) {
      await this.laneInputService.upsertCsvUploadMetadata(id, req.authContext!.userId, dto.csvUpload);
    }
    if (dto.discoveryConfig) {
      await this.laneInputService.upsertDiscoveryConfig(id, dto.discoveryConfig);
    }
    return this.laneInputService.getLaneInputPresenceSummary(id);
  }

  @Get(":id/readiness")
  async getReadiness(@Param("id") id: string) {
    const latest = await this.readinessSnapshotService.getLatest(id);
    if (latest) return latest;
    return this.readinessSnapshotService.recomputeAndPersist(id, undefined);
  }

  @Post(":id/validate-readiness")
  validateReadiness(
    @Param("id") id: string,
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    return this.readinessSnapshotService.recomputeAndPersist(id, req.authContext);
  }

  @Post(":id/launch")
  launchCampaign(
    @Param("id") id: string,
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    return this.launchService.requestLaunch(id, req.authContext);
  }

  @Get(":id/runtime")
  getRuntime(@Param("id") id: string) {
    return this.pipelineStatusService.getRuntime(id);
  }

  @Post(":id/pause")
  pauseCampaign(@Param("id") id: string) {
    return this.pauseService.pauseCampaign(id);
  }

  @Post(":id/unpause")
  unpauseCampaign(@Param("id") id: string) {
    return this.pauseService.unpauseCampaign(id);
  }

  @Get(":id/dispatch-jobs")
  getDispatchJobs(@Param("id") id: string, @Query("page") page?: string, @Query("pageSize") pageSize?: string) {
    return this.pipelineStatusService.listDispatchJobs(id, page ? Number(page) : 1, pageSize ? Number(pageSize) : 50);
  }

  @Get(":id/enrollments")
  getEnrollments(@Param("id") id: string, @Query("page") page?: string, @Query("pageSize") pageSize?: string) {
    return this.pipelineStatusService.listEnrollments(id, page ? Number(page) : 1, pageSize ? Number(pageSize) : 50);
  }

  @Post(":id/run-launch-population")
  runLaunchPopulation(
    @Param("id") id: string,
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    return this.launchPopulationOrchestrationService.orchestrateLaunchPopulation(id, req.authContext);
  }

  @Get(":id/pipeline-status")
  getPipelineStatus(@Param("id") id: string) {
    return this.pipelineStatusService.getPipelineStatus(id);
  }

  @Get(":id/candidates")
  getCandidates(
    @Param("id") id: string,
    @Query("status") status?: string,
    @Query("lane") lane?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string
  ) {
    return this.pipelineStatusService.listCandidates({
      campaignId: id,
      status,
      lane,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined
    });
  }

  @Get(":id/pool-summary")
  getPoolSummary(@Param("id") id: string) {
    return this.pipelineStatusService.getPoolSummary(id);
  }

  @Get(":id/replenishment")
  getReplenishmentSummary(
    @Param("id") id: string,
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    this.assertAdmin(req);
    return this.replenishmentApiService.getCampaignReplenishmentSummary(id);
  }

  @Get(":id/replenishment-runs")
  getReplenishmentRuns(
    @Param("id") id: string,
    @Query("page") page: string | undefined,
    @Query("pageSize") pageSize: string | undefined,
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    this.assertAdmin(req);
    return this.replenishmentApiService.listCampaignReplenishmentRuns(id, page ? Number(page) : 1, pageSize ? Number(pageSize) : 25);
  }

  @Get("/replenishment-runs/:id")
  getReplenishmentRunDetail(
    @Param("id") id: string,
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    this.assertAdmin(req);
    return this.replenishmentApiService.getReplenishmentRunDetail(id);
  }

  @Get(":id/pool-sufficiency")
  getPoolSufficiency(
    @Param("id") id: string,
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    this.assertAdmin(req);
    return this.replenishmentApiService.getCampaignPoolSufficiency(id);
  }

  @Post(":id/replenishment/retry")
  retryReplenishment(
    @Param("id") id: string,
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    this.assertAdmin(req);
    return this.replenishmentApiService.retryLatestFailedRun(id, req.authContext!);
  }

  @Get(":id/source-runs")
  getSourceRuns(@Param("id") id: string, @Query("page") page?: string, @Query("pageSize") pageSize?: string) {
    return this.pipelineStatusService.listSourceRuns(id, page ? Number(page) : 1, pageSize ? Number(pageSize) : 50);
  }

  @Get("/source-runs/:id/raw-inputs")
  getSourceRunRawInputs(@Param("id") id: string, @Query("page") page?: string, @Query("pageSize") pageSize?: string) {
    return this.pipelineStatusService.listRawInputs(id, page ? Number(page) : 1, pageSize ? Number(pageSize) : 50);
  }

  @Get("/source-runs/:id/dedupe-decisions")
  getSourceRunDedupeDecisions(@Param("id") id: string, @Query("page") page?: string, @Query("pageSize") pageSize?: string) {
    return this.pipelineStatusService.listDedupeDecisions(id, page ? Number(page) : 1, pageSize ? Number(pageSize) : 50);
  }

  @Get("/source-runs/:id/normalized-candidates")
  getSourceRunNormalizedCandidates(@Param("id") id: string, @Query("page") page?: string, @Query("pageSize") pageSize?: string) {
    return this.pipelineStatusService.listNormalizedCandidates(id, page ? Number(page) : 1, pageSize ? Number(pageSize) : 50);
  }

  @Get(":id/launch-records")
  getLaunchRecords(@Param("id") id: string) {
    return this.launchAuditService.getLaunchHistory(id);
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

