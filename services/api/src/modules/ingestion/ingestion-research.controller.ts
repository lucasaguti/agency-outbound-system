import { Body, Controller, Get, Headers, Param, Post, Query } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CandidateResearchOrchestrationService } from "./candidate-research-orchestration.service";
import { CreateResearchDiscoveryRunDto } from "./dto/create-research-discovery-run.dto";
import { CreateSeedGuidedResearchRunDto } from "./dto/create-seed-guided-research-run.dto";
import { CreateSeedResearchProfileDto } from "./dto/create-seed-research-profile.dto";
import { CreateSeedResearchProfilesBulkDto } from "./dto/create-seed-research-profiles-bulk.dto";
import { GetCandidateGeographyDto } from "./dto/get-candidate-geography.dto";
import { GetResearchProvenanceDto } from "./dto/get-research-provenance.dto";
import { GetCandidateSendabilityDto } from "./dto/get-candidate-sendability.dto";
import { HandoffResearchCandidateDto } from "./dto/handoff-research-candidate.dto";
import { ListSendableQueueDto } from "./dto/list-sendable-queue.dto";
import { ListResearchDuplicatesDto } from "./dto/list-research-duplicates.dto";
import { MergeAccountDto } from "./dto/merge-account.dto";
import { MergeContactDto } from "./dto/merge-contact.dto";
import { ListResearchRunsDto } from "./dto/list-research-runs.dto";
import { RerunCandidateGeographyDto } from "./dto/rerun-candidate-geography.dto";
import { ListSeedResearchProfilesDto } from "./dto/list-seed-research-profiles.dto";
import { RerunResearchRunDto } from "./dto/rerun-research-run.dto";
import { ReviewResearchCandidateDto } from "./dto/review-research-candidate.dto";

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

  @Post("seed-profiles/bulk")
  createSeedProfilesBulk(@Body() dto: CreateSeedResearchProfilesBulkDto, @RequestContext() context: TenantRequestContext) {
    return this.candidateResearchOrchestrationService.createSeedProfilesBulk(dto, context);
  }

  @Post("seed-runs")
  createSeedRun(@Body() dto: CreateSeedGuidedResearchRunDto, @RequestContext() context: TenantRequestContext) {
    return this.candidateResearchOrchestrationService.createSeedRun(dto, context);
  }

  @Post("seed-profiles/:profileId/run")
  createSeedRunFromProfile(
    @Param("profileId") profileId: string,
    @Body() dto: Omit<CreateSeedGuidedResearchRunDto, "seedResearchProfileId">,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.candidateResearchOrchestrationService.createSeedRunFromProfile(profileId, dto, context);
  }

  @Get("runs")
  listRuns(@Query() query: ListResearchRunsDto) {
    return this.candidateResearchOrchestrationService.listRuns(query);
  }

  @Get("runs/:runId")
  getRun(@Param("runId") runId: string) {
    return this.candidateResearchOrchestrationService.getRun(runId);
  }

  @Post("runs/:runId/rerun")
  rerun(@Param("runId") runId: string, @Body() dto: RerunResearchRunDto, @RequestContext() context: TenantRequestContext) {
    return this.candidateResearchOrchestrationService.rerun(runId, dto, context);
  }

  @Get("runs/:runId/evidence")
  getRunEvidence(@Param("runId") runId: string) {
    return this.candidateResearchOrchestrationService.getRunEvidence(runId);
  }

  @Get("runs/:runId/hypotheses")
  getRunHypotheses(@Param("runId") runId: string) {
    return this.candidateResearchOrchestrationService.getRunHypotheses(runId);
  }

  @Get("runs/:runId/geography")
  getRunGeography(@Param("runId") runId: string) {
    return this.candidateResearchOrchestrationService.getRunGeography(runId);
  }

  @Get("duplicates/accounts")
  listDuplicateAccounts(@Query() query: ListResearchDuplicatesDto) {
    return this.candidateResearchOrchestrationService.listDuplicateAccounts(query);
  }

  @Get("duplicates/contacts")
  listDuplicateContacts(@Query() query: ListResearchDuplicatesDto) {
    return this.candidateResearchOrchestrationService.listDuplicateContacts(query);
  }

  @Post("merge/account")
  mergeAccount(@Body() dto: MergeAccountDto, @RequestContext() context: TenantRequestContext) {
    return this.candidateResearchOrchestrationService.mergeAccount(dto, context);
  }

  @Post("merge/contact")
  mergeContact(@Body() dto: MergeContactDto, @RequestContext() context: TenantRequestContext) {
    return this.candidateResearchOrchestrationService.mergeContact(dto, context);
  }

  @Post("review/decision")
  reviewCandidate(@Body() dto: ReviewResearchCandidateDto, @RequestContext() context: TenantRequestContext) {
    return this.candidateResearchOrchestrationService.reviewCandidate(dto, context);
  }

  @Get("provenance")
  getCandidateProvenance(@Query() query: GetResearchProvenanceDto) {
    return this.candidateResearchOrchestrationService.getCandidateProvenance(query);
  }

  @Get("candidates/geography")
  getCandidateGeography(@Query() query: GetCandidateGeographyDto) {
    return this.candidateResearchOrchestrationService.getCandidateGeography(query);
  }

  @Post("candidates/geography/rerun")
  rerunCandidateGeography(@Body() dto: RerunCandidateGeographyDto, @RequestContext() context: TenantRequestContext) {
    return this.candidateResearchOrchestrationService.rerunCandidateGeography(dto, context);
  }

  @Get("candidates/sendability")
  getCandidateSendability(@Query() query: GetCandidateSendabilityDto) {
    return this.candidateResearchOrchestrationService.getCandidateSendability(query);
  }

  @Post("candidates/handoff")
  handoffCandidate(@Body() dto: HandoffResearchCandidateDto, @RequestContext() context: TenantRequestContext) {
    return this.candidateResearchOrchestrationService.handoffCandidate(dto, context);
  }

  @Get("sendable-queue")
  listSendableQueue(@Query() query: ListSendableQueueDto) {
    return this.candidateResearchOrchestrationService.listSendableQueue(query);
  }

  @Post("runs/:runId/process")
  @Public()
  processRun(@Param("runId") runId: string, @Headers("x-candidate-research-token") token?: string) {
    return this.candidateResearchOrchestrationService.processRun(runId, token);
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

