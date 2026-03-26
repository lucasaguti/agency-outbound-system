import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateAccountIngestionRunDto } from "./dto/create-account-ingestion-run.dto";
import { ListAccountCandidatesDto } from "./dto/list-account-candidates.dto";
import { ListIngestionRunsDto } from "./dto/list-ingestion-runs.dto";
import { IngestionService } from "./ingestion.service";

@TenantScoped()
@PrincipalTypes("operator")
@Controller("ingestion")
export class IngestionController {
  constructor(private readonly ingestionService: IngestionService) {}

  @Post("account-runs")
  createAccountRun(@Body() dto: CreateAccountIngestionRunDto, @RequestContext() context: TenantRequestContext) {
    return this.ingestionService.createAccountRun(dto, context);
  }

  @Get("account-runs")
  listRuns(@Query() query: ListIngestionRunsDto) {
    return this.ingestionService.listRuns(query);
  }

  @Get("account-runs/:runId")
  getRun(@Param("runId") runId: string) {
    return this.ingestionService.getRun(runId);
  }

  @Get("account-runs/:runId/candidates")
  listCandidates(@Param("runId") runId: string, @Query() query: ListAccountCandidatesDto) {
    return this.ingestionService.listCandidates(runId, query);
  }

  @Get("account-candidates/:candidateId")
  getCandidate(@Param("candidateId") candidateId: string) {
    return this.ingestionService.getCandidate(candidateId);
  }
}

