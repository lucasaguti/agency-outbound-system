import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { WeeklyReportScope } from "@repo/db";
import { IsDateString, IsEnum, IsOptional, IsString } from "class-validator";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { ReportsService } from "./reports.service";

class GenerateWeeklyReportDto {
  @IsString()
  clientId!: string;

  @IsOptional()
  @IsEnum(WeeklyReportScope)
  scope?: WeeklyReportScope;

  @IsOptional()
  @IsDateString()
  anchorDate?: string;

  @IsOptional()
  @IsString()
  timezone?: string;
}

@TenantScoped()
@PrincipalTypes("operator", "client")
@Controller("reports")
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get()
  listReports(
    @Query("clientId") clientId: string | undefined,
    @Query("limit") limit: string | undefined,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.reportsService.listReports(
      {
        clientId,
        limit: limit ? Number(limit) : undefined
      },
      context
    );
  }

  @Get("client/:clientId/overview")
  getClientOverview(@Param("clientId") clientId: string, @RequestContext() context: TenantRequestContext) {
    return this.reportsService.getClientOverview(clientId, context);
  }

  @Get("campaign/:campaignId/handoffs")
  getCampaignHandoffLog(
    @Param("campaignId") campaignId: string,
    @Query("limit") limit: string | undefined,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.reportsService.getCampaignHandoffLog(campaignId, context, limit ? Number(limit) : undefined);
  }

  @Get(":reportId")
  getReport(@Param("reportId") reportId: string, @RequestContext() context: TenantRequestContext) {
    return this.reportsService.getReport(reportId, context);
  }

  @Get(":reportId/export.csv")
  exportCsv(@Param("reportId") reportId: string, @RequestContext() context: TenantRequestContext) {
    return this.reportsService.exportCsv(reportId, context);
  }

  @Post("generate")
  generateWeeklyReport(@Body() dto: GenerateWeeklyReportDto, @RequestContext() context: TenantRequestContext) {
    return this.reportsService.generateWeeklyReport(dto, context);
  }
}
