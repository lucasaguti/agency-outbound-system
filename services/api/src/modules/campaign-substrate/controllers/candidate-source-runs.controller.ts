import { Controller, ForbiddenException, Get, Param, Query, Req } from "@nestjs/common";
import type { Request } from "express";
import { CampaignPipelineStatusService } from "../services/campaign-pipeline-status.service";

@Controller("source-runs")
export class CandidateSourceRunsController {
  constructor(private readonly pipelineStatusService: CampaignPipelineStatusService) {}

  private assertAdmin(req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }) {
    if (!req.authContext?.userId || req.authContext.role !== "ADMIN") {
      throw new ForbiddenException("admin_access_required");
    }
  }

  @Get(":id/raw-inputs")
  getSourceRunRawInputs(
    @Param("id") id: string,
    @Query("page") page: string | undefined,
    @Query("pageSize") pageSize: string | undefined,
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    this.assertAdmin(req);
    return this.pipelineStatusService.listRawInputs(id, page ? Number(page) : 1, pageSize ? Number(pageSize) : 50);
  }

  @Get(":id/dedupe-decisions")
  getSourceRunDedupeDecisions(
    @Param("id") id: string,
    @Query("page") page: string | undefined,
    @Query("pageSize") pageSize: string | undefined,
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    this.assertAdmin(req);
    return this.pipelineStatusService.listDedupeDecisions(id, page ? Number(page) : 1, pageSize ? Number(pageSize) : 50);
  }

  @Get(":id/normalized-candidates")
  getSourceRunNormalizedCandidates(
    @Param("id") id: string,
    @Query("page") page: string | undefined,
    @Query("pageSize") pageSize: string | undefined,
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }
  ) {
    this.assertAdmin(req);
    return this.pipelineStatusService.listNormalizedCandidates(id, page ? Number(page) : 1, pageSize ? Number(pageSize) : 50);
  }
}

