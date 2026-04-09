import { Body, Controller, Get, Headers, Param, Post, Query, UnauthorizedException } from "@nestjs/common";
import { IsBooleanString, IsIn, IsOptional, IsString } from "class-validator";
import { loadAppEnv } from "@repo/config";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { OutboundCompositionService } from "./outbound-composition.service";

class CompositionRunsQueryDto {
  @IsOptional()
  @IsString()
  campaignId?: string;

  @IsOptional()
  @IsString()
  sequenceEnrollmentId?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  compositionMode?: string;

  @IsOptional()
  @IsString()
  providerName?: string;

  @IsOptional()
  @IsBooleanString()
  fallbackUsed?: string;

  @IsOptional()
  @IsBooleanString()
  reviewRequired?: string;

  @IsOptional()
  @IsString()
  createdFrom?: string;

  @IsOptional()
  @IsString()
  createdTo?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}

class CompositionRunHistoryQueryDto {
  @IsOptional()
  @IsString()
  limit?: string;
}

class RetryRunDto {
  @IsString()
  reason!: string;

  @IsOptional()
  forceRerun?: boolean;

  @IsOptional()
  useLatestPromptVersion?: boolean;

  @IsOptional()
  regenerateContext?: boolean;
}

class OverrideRunDto {
  @IsString()
  reason!: string;

  @IsIn(["accept_deterministic_fallback", "approve_manual_edit", "mark_approved"])
  action!: "accept_deterministic_fallback" | "approve_manual_edit" | "mark_approved";

  @IsOptional()
  @IsString()
  subjectRendered?: string;

  @IsOptional()
  @IsString()
  bodyRendered?: string;
}

class PreExecutionActionDto {
  @IsString()
  approvalReason!: string;

  @IsString()
  currentPromptSnapshotHash!: string;
}

class ExecuteApprovedDto {
  @IsString()
  currentPromptSnapshotHash!: string;
}

@TenantScoped()
@PrincipalTypes("operator")
@Controller("outbound-composition")
export class OutboundCompositionController {
  private readonly env = loadAppEnv();
  private readonly outboundCompositionToken = String(
    (this.env as Record<string, unknown>).OUTBOUND_COMPOSITION_INTERNAL_TOKEN ?? ""
  ).trim();

  constructor(private readonly outboundCompositionService: OutboundCompositionService) {}

  @Get("runs")
  @Roles("ADMIN", "OPERATOR")
  listRuns(@Query() query: CompositionRunsQueryDto, @RequestContext() context: TenantRequestContext) {
    const parsedLimit = query?.limit ? Number(query.limit) : undefined;
    return this.outboundCompositionService.listRuns(
      {
        campaignId: query?.campaignId,
        sequenceEnrollmentId: query?.sequenceEnrollmentId,
        status: query?.status,
        compositionMode: query?.compositionMode,
        providerName: query?.providerName,
        fallbackUsed: query?.fallbackUsed === undefined ? undefined : query.fallbackUsed === "true",
        reviewRequired: query?.reviewRequired === undefined ? undefined : query.reviewRequired === "true",
        createdFrom: query?.createdFrom,
        createdTo: query?.createdTo,
        limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined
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
  @Roles("ADMIN", "OPERATOR")
  getRun(@Param("runId") runId: string, @RequestContext() context: TenantRequestContext) {
    return this.outboundCompositionService.getRun(runId, context);
  }

  @Get("runs/:runId/history")
  @Roles("ADMIN", "OPERATOR")
  getRunHistory(
    @Param("runId") runId: string,
    @Query() query: CompositionRunHistoryQueryDto,
    @RequestContext() context: TenantRequestContext
  ) {
    const parsedLimit = query?.limit ? Number(query.limit) : undefined;
    return this.outboundCompositionService.getRunHistory(
      runId,
      context,
      Number.isFinite(parsedLimit) ? parsedLimit : undefined
    );
  }

  @Post("runs/:runId/preview-prompt")
  @Roles("ADMIN", "OPERATOR")
  previewPromptRun(@Param("runId") runId: string, @RequestContext() context: TenantRequestContext) {
    return this.outboundCompositionService.previewPromptRun(runId, context);
  }

  @Post("runs/:runId/approve-pre-execution")
  @Roles("ADMIN")
  approvePreExecutionRun(
    @Param("runId") runId: string,
    @Body() body: PreExecutionActionDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.outboundCompositionService.approvePreExecutionRun(
      {
        runId,
        approvalReason: body.approvalReason,
        currentPromptSnapshotHash: body.currentPromptSnapshotHash
      },
      context
    );
  }

  @Post("runs/:runId/reject-pre-execution")
  @Roles("ADMIN")
  rejectPreExecutionRun(
    @Param("runId") runId: string,
    @Body() body: PreExecutionActionDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.outboundCompositionService.rejectPreExecutionRun(
      {
        runId,
        approvalReason: body.approvalReason,
        currentPromptSnapshotHash: body.currentPromptSnapshotHash
      },
      context
    );
  }

  @Post("runs/:runId/execute-approved")
  @Roles("ADMIN")
  executeApprovedRun(
    @Param("runId") runId: string,
    @Body() body: ExecuteApprovedDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.outboundCompositionService.executeApprovedRun(
      {
        runId,
        currentPromptSnapshotHash: body.currentPromptSnapshotHash
      },
      context
    );
  }

  @Post("runs/:runId/retry")
  @Roles("ADMIN")
  retryRun(@Param("runId") runId: string, @Body() body: RetryRunDto, @RequestContext() context: TenantRequestContext) {
    return this.outboundCompositionService.retryRun(runId, body, context);
  }

  @Post("runs/:runId/override")
  @Roles("ADMIN")
  overrideRun(@Param("runId") runId: string, @Body() body: OverrideRunDto, @RequestContext() context: TenantRequestContext) {
    return this.outboundCompositionService.overrideRun(runId, body, context);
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

