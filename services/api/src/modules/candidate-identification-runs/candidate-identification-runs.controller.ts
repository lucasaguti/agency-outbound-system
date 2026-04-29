import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CandidateIdentificationRunsService } from "./candidate-identification-runs.service";
import { CreateCandidateIdentificationRunDto } from "./dto/create-candidate-identification-run.dto";

@TenantScoped()
@PrincipalTypes("operator", "client")
@Controller("candidate-identification-runs")
export class CandidateIdentificationRunsController {
  constructor(private readonly candidateIdentificationRunsService: CandidateIdentificationRunsService) {}

  @Post()
  createRun(@Body() dto: CreateCandidateIdentificationRunDto, @RequestContext() context: TenantRequestContext) {
    return this.candidateIdentificationRunsService.createRun(dto, context);
  }

  @Get()
  listRuns(
    @Query("campaignId") campaignId: string | undefined,
    @Query("limit") limit: string | undefined,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.candidateIdentificationRunsService.listRuns(
      {
        campaignId,
        limit: limit ? Number(limit) : undefined
      },
      context
    );
  }

  @Get(":runId")
  getRun(@Param("runId") runId: string, @RequestContext() context: TenantRequestContext) {
    return this.candidateIdentificationRunsService.getRun(runId, context);
  }
}

