import { Body, Controller, Get, Headers, Param, Post, Query, UnauthorizedException } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { OverrideLlmAssistDto } from "./dto/override-llm-assist.dto";
import { ListLlmReviewQueueDto } from "./dto/list-llm-review-queue.dto";
import { ListSendableSummaryDto } from "./dto/list-sendable-summary.dto";
import { RunLlmAssistDto } from "./dto/run-llm-assist.dto";
import { IngestionLlmAssistService } from "./ingestion-llm-assist.service";

@TenantScoped()
@PrincipalTypes("operator")
@Controller("ingestion-llm-assist")
export class IngestionLlmAssistController {
  private readonly env = loadAppEnv();

  constructor(private readonly ingestionLlmAssistService: IngestionLlmAssistService) {}

  @Post("account-candidates/:candidateId/run")
  runAccountCandidate(
    @Param("candidateId") candidateId: string,
    @Body() dto: RunLlmAssistDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.ingestionLlmAssistService.runAccountCandidate(candidateId, dto, context);
  }

  @Post("contact-candidates/:candidateId/run")
  runContactCandidate(
    @Param("candidateId") candidateId: string,
    @Body() dto: RunLlmAssistDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.ingestionLlmAssistService.runContactCandidate(candidateId, dto, context);
  }

  @Get("contact-candidates/:candidateId")
  getContactCandidate(@Param("candidateId") candidateId: string) {
    return this.ingestionLlmAssistService.getContactCandidateMergedView(candidateId);
  }

  @Get("contact-candidates/review-queue")
  listReviewQueue(@Query() query: ListLlmReviewQueueDto) {
    return this.ingestionLlmAssistService.listReviewQueue(query);
  }

  @Get("sendable-summary")
  listSendableSummary(@Query() query: ListSendableSummaryDto) {
    return this.ingestionLlmAssistService.listSendableSummary(query);
  }

  @Post("contact-candidates/:candidateId/override")
  overrideContactCandidate(
    @Param("candidateId") candidateId: string,
    @Body() dto: OverrideLlmAssistDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.ingestionLlmAssistService.overrideContactCandidate(candidateId, dto, context);
  }

  @Get("executions/:executionId")
  getExecution(@Param("executionId") executionId: string) {
    return this.ingestionLlmAssistService.getExecution(executionId);
  }

  @Public()
  @Post("executions/:executionId/process")
  processExecution(
    @Param("executionId") executionId: string,
    @Headers("x-llm-execution-token") executionToken?: string
  ) {
    if (!executionToken) {
      throw new UnauthorizedException("internal_token_missing");
    }
    if (executionToken !== this.env.LLM_EXECUTION_INTERNAL_TOKEN) {
      throw new UnauthorizedException("internal_token_invalid");
    }
    return this.ingestionLlmAssistService.processExecution(executionId);
  }
}

