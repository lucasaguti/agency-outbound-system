import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { IsOptional, IsString } from "class-validator";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { SystemOperationsService } from "./system-operations.service";

class PreflightHistoryQueryDto {
  @IsOptional()
  @IsString()
  limit?: string;
}

@PrincipalTypes("operator")
@Roles("ADMIN")
@Controller("system")
export class SystemOperationsController {
  constructor(private readonly systemOperationsService: SystemOperationsService) {}

  @Get("health")
  getHealthSnapshot() {
    return this.systemOperationsService.getHealthSnapshot();
  }

  @Post("preflight/run")
  runPreflight(@RequestContext() context: TenantRequestContext) {
    return this.systemOperationsService.runPreflight(context);
  }

  @Get("preflight/latest")
  getLatestPreflight() {
    return this.systemOperationsService.getLatestPreflight();
  }

  @Get("preflight/history")
  getPreflightHistory(@Query() query: PreflightHistoryQueryDto) {
    const parsedLimit = query?.limit ? Number(query.limit) : undefined;
    return this.systemOperationsService.getPreflightHistory(Number.isFinite(parsedLimit) ? parsedLimit : undefined);
  }

  @Get("preflight/:runId")
  getPreflightDetail(@Param("runId") runId: string) {
    return this.systemOperationsService.getPreflightDetail(runId);
  }

  @Get("operations/health")
  getHealthSnapshotAlias() {
    return this.systemOperationsService.getHealthSnapshot();
  }

  @Post("operations/preflight/run")
  runPreflightAlias(@RequestContext() context: TenantRequestContext) {
    return this.systemOperationsService.runPreflight(context);
  }

  @Get("operations/preflight/latest")
  getLatestPreflightAlias() {
    return this.systemOperationsService.getLatestPreflight();
  }

  @Get("operations/preflight/history")
  getPreflightHistoryAlias(@Query() query: PreflightHistoryQueryDto) {
    const parsedLimit = query?.limit ? Number(query.limit) : undefined;
    return this.systemOperationsService.getPreflightHistory(Number.isFinite(parsedLimit) ? parsedLimit : undefined);
  }

  @Get("operations/preflight/:runId")
  getPreflightDetailAlias(@Param("runId") runId: string) {
    return this.systemOperationsService.getPreflightDetail(runId);
  }
}

