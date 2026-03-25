import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { LeadPoolWarningStatus } from "@repo/db";
import { IsEnum, IsOptional, IsString } from "class-validator";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateLeadPoolSnapshotDto } from "./dto/create-lead-pool-snapshot.dto";
import { LeadPoolService } from "./lead-pool.service";

class ListLeadPoolSnapshotsQueryDto {
  @IsOptional()
  @IsString()
  campaignId?: string;

  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @IsEnum(LeadPoolWarningStatus)
  warningStatus?: LeadPoolWarningStatus;

  @IsOptional()
  @IsString()
  limit?: string;
}

@TenantScoped()
@PrincipalTypes("operator", "client")
@Controller("lead-pool")
export class LeadPoolController {
  constructor(private readonly leadPoolService: LeadPoolService) {}

  @Get()
  listSnapshots(@Query() query: ListLeadPoolSnapshotsQueryDto) {
    const parsedLimit = query?.limit ? Number(query.limit) : undefined;
    return this.leadPoolService.listSnapshots({
      campaignId: query?.campaignId,
      clientId: query?.clientId,
      warningStatus: query?.warningStatus,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined
    });
  }

  @Get(":snapshotId")
  getSnapshot(@Param("snapshotId") snapshotId: string) {
    return this.leadPoolService.getSnapshot(snapshotId);
  }

  @Get("campaign/:campaignId")
  listByCampaign(@Param("campaignId") campaignId: string, @Query("limit") limit?: string) {
    return this.leadPoolService.listByCampaign(campaignId, limit ? Number(limit) : undefined);
  }

  @Post("snapshot")
  createSnapshot(@Body() dto: CreateLeadPoolSnapshotDto, @RequestContext() context: TenantRequestContext) {
    return this.leadPoolService.createSnapshot(dto, context);
  }
}
