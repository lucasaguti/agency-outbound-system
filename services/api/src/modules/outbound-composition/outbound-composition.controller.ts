import { Body, Controller, Get, Headers, Param, Post, Query, UnauthorizedException } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { OutboundCompositionService } from "./outbound-composition.service";

@TenantScoped()
@PrincipalTypes("operator", "client")
@Controller("outbound-composition")
export class OutboundCompositionController {
  private readonly env = loadAppEnv();
  private readonly outboundCompositionToken = String(
    (this.env as Record<string, unknown>).OUTBOUND_COMPOSITION_INTERNAL_TOKEN ?? ""
  ).trim();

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

  @Public()
  @Post("process")
  processForWorker(
    @Body() body: { sequenceEnrollmentId?: string; stepNumber?: number; forceRerun?: boolean },
    @Headers("x-outbound-composition-token") compositionToken?: string
  ) {
    if (!compositionToken) {
      throw new UnauthorizedException("internal_token_missing");
    }
    if (compositionToken !== this.outboundCompositionToken) {
      throw new UnauthorizedException("internal_token_invalid");
    }

    return this.outboundCompositionService.ensureArtifactForEnrollmentStepWorker({
      sequenceEnrollmentId: String(body.sequenceEnrollmentId ?? ""),
      stepNumber: Number(body.stepNumber ?? 0),
      forceRerun: Boolean(body.forceRerun)
    });
  }

  @Get("runs/:runId")
  getRun(@Param("runId") runId: string, @RequestContext() context: TenantRequestContext) {
    return this.outboundCompositionService.getRun(runId, context);
  }

  @Post("compose")
  composeForEnrollmentStep(
    @Body() body: { sequenceEnrollmentId?: string; stepNumber?: number; forceRerun?: boolean },
    @RequestContext() context: TenantRequestContext
  ) {
    return this.outboundCompositionService.ensureArtifactForEnrollmentStep(
      {
        sequenceEnrollmentId: String(body.sequenceEnrollmentId ?? ""),
        stepNumber: Number(body.stepNumber ?? 0),
        forceRerun: Boolean(body.forceRerun)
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

  @Public()
  @Post("preview")
  previewForInternal(
    @Body() body: { sequenceEnrollmentId?: string; stepNumber?: number; forceRerun?: boolean },
    @Headers("x-outbound-composition-token") compositionToken?: string
  ) {
    if (!compositionToken) {
      throw new UnauthorizedException("internal_token_missing");
    }
    if (compositionToken !== this.outboundCompositionToken) {
      throw new UnauthorizedException("internal_token_invalid");
    }

    return this.outboundCompositionService.previewComposition({
      sequenceEnrollmentId: String(body.sequenceEnrollmentId ?? ""),
      stepNumber: Number(body.stepNumber ?? 0),
      forceRerun: Boolean(body.forceRerun)
    });
  }
}

