import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CandidateResearchOrchestrationService } from "./candidate-research-orchestration.service";
import { CreateResearchDiscoveryRunDto } from "./dto/create-research-discovery-run.dto";
import { CreateSeedGuidedResearchRunDto } from "./dto/create-seed-guided-research-run.dto";
import { CreateSeedResearchProfileDto } from "./dto/create-seed-research-profile.dto";
import { ListResearchRunsDto } from "./dto/list-research-runs.dto";
import { ListSeedResearchProfilesDto } from "./dto/list-seed-research-profiles.dto";

@TenantScoped()
@PrincipalTypes("operator")
@Controller("ingestion/research")
export class IngestionResearchController {
  constructor(private readonly candidateResearchOrchestrationService: CandidateResearchOrchestrationService) {}

  @Post("discovery-runs")
  createDiscoveryRun(@Body() dto: CreateResearchDiscoveryRunDto, @RequestContext() context: TenantRequestContext) {
    return this.candidateResearchOrchestrationService.createDiscoveryRun(dto, context);
  }

  @Post("seed-profiles")
  createSeedProfile(@Body() dto: CreateSeedResearchProfileDto, @RequestContext() context: TenantRequestContext) {
    return this.candidateResearchOrchestrationService.createSeedProfile(dto, context);
  }

  @Post("seed-runs")
  createSeedRun(@Body() dto: CreateSeedGuidedResearchRunDto, @RequestContext() context: TenantRequestContext) {
    return this.candidateResearchOrchestrationService.createSeedRun(dto, context);
  }

  @Get("runs")
  listRuns(@Query() query: ListResearchRunsDto) {
    return this.candidateResearchOrchestrationService.listRuns(query);
  }

  @Get("runs/:runId")
  getRun(@Param("runId") runId: string) {
    return this.candidateResearchOrchestrationService.getRun(runId);
  }

  @Get("seed-profiles")
  listSeedProfiles(@Query() query: ListSeedResearchProfilesDto) {
    return this.candidateResearchOrchestrationService.listSeedProfiles(query);
  }

  @Get("seed-profiles/:profileId")
  getSeedProfile(@Param("profileId") profileId: string) {
    return this.candidateResearchOrchestrationService.getSeedProfile(profileId);
  }
}

