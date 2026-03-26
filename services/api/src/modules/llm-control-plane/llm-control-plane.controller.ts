import { Body, Controller, Get, Param, Post, Put, Query } from "@nestjs/common";
import { IsOptional, IsString } from "class-validator";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { SystemOperationsService } from "../system-operations/system-operations.service";
import { SelectPromptVersionDto } from "./dto/select-prompt-version.dto";
import { UpdateLlmRuntimeSettingsDto } from "./dto/update-runtime-settings.dto";
import { LlmControlPlaneService } from "./llm-control-plane.service";

class ListExecutionsQueryDto {
  @IsOptional()
  @IsString()
  limit?: string;
}

@PrincipalTypes("operator")
@Roles("ADMIN")
@Controller("admin/llm-assist")
export class LlmControlPlaneController {
  constructor(
    private readonly llmControlPlaneService: LlmControlPlaneService,
    private readonly systemOperationsService: SystemOperationsService
  ) {}

  @Get("runtime-settings")
  getRuntimeSettings() {
    return this.llmControlPlaneService.getRuntimeSettings();
  }

  @Put("runtime-settings")
  updateRuntimeSettings(@Body() dto: UpdateLlmRuntimeSettingsDto, @RequestContext() context: TenantRequestContext) {
    return this.llmControlPlaneService.updateRuntimeSettings(dto, context);
  }

  @Post("enable")
  enable(@RequestContext() context: TenantRequestContext) {
    return this.llmControlPlaneService.enableLive(context);
  }

  @Post("disable")
  disable(@RequestContext() context: TenantRequestContext) {
    return this.llmControlPlaneService.disableLive(context);
  }

  @Post("kill-switch")
  killSwitch(@RequestContext() context: TenantRequestContext) {
    return this.llmControlPlaneService.openKillSwitch(context);
  }

  @Post("clear-kill-switch")
  clearKillSwitch(@RequestContext() context: TenantRequestContext) {
    return this.llmControlPlaneService.clearKillSwitch(context);
  }

  @Post("prompt-version/select")
  selectPromptVersion(@Body() dto: SelectPromptVersionDto, @RequestContext() context: TenantRequestContext) {
    return this.llmControlPlaneService.selectPromptVersion(dto.promptVersion, context);
  }

  @Post("run-preflight")
  runPreflight(@RequestContext() context: TenantRequestContext) {
    return this.systemOperationsService.runPreflight(context);
  }

  @Get("health")
  async getHealth() {
    const [runtime, systemHealth] = await Promise.all([
      this.llmControlPlaneService.getRuntimeSettings(),
      this.systemOperationsService.getHealthSnapshot()
    ]);
    return {
      runtime,
      systemHealth
    };
  }

  @Get("usage")
  getUsage() {
    return this.llmControlPlaneService.getUsageSummary();
  }

  @Get("executions")
  listExecutions(@Query() query: ListExecutionsQueryDto) {
    const parsedLimit = query?.limit ? Number(query.limit) : undefined;
    return this.llmControlPlaneService.getExecutionList(Number.isFinite(parsedLimit) ? parsedLimit : undefined);
  }

  @Get("executions/:executionId")
  getExecution(@Param("executionId") executionId: string) {
    return this.llmControlPlaneService.getExecutionDetail(executionId);
  }
}

