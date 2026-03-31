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
@Controller("system")
export class SystemOperationsController {
  constructor(private readonly systemOperationsService: SystemOperationsService) {}

  @Get("health")
  @Roles("ADMIN", "OPERATOR")
  getHealthSnapshot() {
    return this.systemOperationsService.getHealthSnapshot();
  }

  @Post("preflight/run")
  @Roles("ADMIN", "OPERATOR")
  runPreflight(@RequestContext() context: TenantRequestContext) {
    return this.systemOperationsService.runPreflight(context);
  }

  @Get("preflight/latest")
  @Roles("ADMIN", "OPERATOR")
  getLatestPreflight() {
    return this.systemOperationsService.getLatestPreflight();
  }

  @Get("preflight/freshness")
  @Roles("ADMIN", "OPERATOR")
  getPreflightFreshness() {
    return this.systemOperationsService.getPreflightFreshness();
  }

  @Get("preflight/history")
  @Roles("ADMIN", "OPERATOR")
  getPreflightHistory(@Query() query: PreflightHistoryQueryDto) {
    const parsedLimit = query?.limit ? Number(query.limit) : undefined;
    return this.systemOperationsService.getPreflightHistory(Number.isFinite(parsedLimit) ? parsedLimit : undefined);
  }

  @Get("preflight/:runId")
  @Roles("ADMIN", "OPERATOR")
  getPreflightDetail(@Param("runId") runId: string) {
    return this.systemOperationsService.getPreflightDetail(runId);
  }

  @Get("operations/health")
  @Roles("ADMIN", "OPERATOR")
  getHealthSnapshotAlias() {
    return this.systemOperationsService.getHealthSnapshot();
  }

  @Post("operations/preflight/run")
  @Roles("ADMIN", "OPERATOR")
  runPreflightAlias(@RequestContext() context: TenantRequestContext) {
    return this.systemOperationsService.runPreflight(context);
  }

  @Get("operations/preflight/latest")
  @Roles("ADMIN", "OPERATOR")
  getLatestPreflightAlias() {
    return this.systemOperationsService.getLatestPreflight();
  }

  @Get("operations/preflight/freshness")
  @Roles("ADMIN", "OPERATOR")
  getPreflightFreshnessAlias() {
    return this.systemOperationsService.getPreflightFreshness();
  }

  @Get("operations/preflight/history")
  @Roles("ADMIN", "OPERATOR")
  getPreflightHistoryAlias(@Query() query: PreflightHistoryQueryDto) {
    const parsedLimit = query?.limit ? Number(query.limit) : undefined;
    return this.systemOperationsService.getPreflightHistory(Number.isFinite(parsedLimit) ? parsedLimit : undefined);
  }

  @Get("operations/preflight/:runId")
  @Roles("ADMIN", "OPERATOR")
  getPreflightDetailAlias(@Param("runId") runId: string) {
    return this.systemOperationsService.getPreflightDetail(runId);
  }
}

