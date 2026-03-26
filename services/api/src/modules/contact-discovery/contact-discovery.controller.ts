import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { ContactDiscoveryService } from "./contact-discovery.service";
import { CreateContactDiscoveryRunDto } from "./dto/create-contact-discovery-run.dto";
import { ListContactCandidatesDto } from "./dto/list-contact-candidates.dto";
import { ListContactDiscoveryRunsDto } from "./dto/list-contact-discovery-runs.dto";
import { ReviewContactCandidateDto } from "./dto/review-contact-candidate.dto";

@TenantScoped()
@PrincipalTypes("operator")
@Controller("contact-discovery")
export class ContactDiscoveryController {
  constructor(private readonly contactDiscoveryService: ContactDiscoveryService) {}

  @Post("runs")
  createRun(@Body() dto: CreateContactDiscoveryRunDto, @RequestContext() context: TenantRequestContext) {
    return this.contactDiscoveryService.createRun(dto, context);
  }

  @Get("runs")
  listRuns(@Query() query: ListContactDiscoveryRunsDto) {
    return this.contactDiscoveryService.listRuns(query);
  }

  @Get("runs/:runId")
  getRun(@Param("runId") runId: string) {
    return this.contactDiscoveryService.getRun(runId);
  }

  @Get("runs/:runId/candidates")
  listCandidates(@Param("runId") runId: string, @Query() query: ListContactCandidatesDto) {
    return this.contactDiscoveryService.listCandidates(runId, query);
  }

  @Get("candidates/:candidateId")
  getCandidate(@Param("candidateId") candidateId: string) {
    return this.contactDiscoveryService.getCandidate(candidateId);
  }

  @Post("candidates/:candidateId/review")
  reviewCandidate(
    @Param("candidateId") candidateId: string,
    @Body() dto: ReviewContactCandidateDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.contactDiscoveryService.reviewCandidate(candidateId, dto, context);
  }
}

