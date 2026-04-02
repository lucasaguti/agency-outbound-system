import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { OutboundCompositionService } from "./outbound-composition.service";

@TenantScoped()
@PrincipalTypes("operator", "client")
@Controller("outbound-composition")
export class OutboundCompositionController {
  constructor(private readonly outboundCompositionService: OutboundCompositionService) {}

  @Get("runs")
  listRuns(
    @Query("campaignId") campaignId: string | undefined,
    @Query("sequenceEnrollmentId") sequenceEnrollmentId: string | undefined,
    @Query("limit") limit: string | undefined,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.outboundCompositionService.listRuns(
      {
        campaignId,
        sequenceEnrollmentId,
        limit: limit ? Number(limit) : undefined
      },
      context
    );
  }

  @Get("runs/:runId")
  getRun(@Param("runId") runId: string, @RequestContext() context: TenantRequestContext) {
    return this.outboundCompositionService.getRun(runId, context);
  }

  @Post("compose")
  composeForEnrollmentStep(
    @Body() body: { sequenceEnrollmentId?: string; stepNumber?: number },
    @RequestContext() context: TenantRequestContext
  ) {
    return this.outboundCompositionService.ensureArtifactForEnrollmentStep(
      {
        sequenceEnrollmentId: String(body.sequenceEnrollmentId ?? ""),
        stepNumber: Number(body.stepNumber ?? 0)
      },
      context
    );
  }

  @Post("context")
  getContextEnvelope(
    @Body() body: { sequenceEnrollmentId?: string; stepNumber?: number },
    @RequestContext() context: TenantRequestContext
  ) {
    return this.outboundCompositionService.getContextEnvelope(
      {
        sequenceEnrollmentId: String(body.sequenceEnrollmentId ?? ""),
        stepNumber: Number(body.stepNumber ?? 0)
      },
      context
    );
  }
}

