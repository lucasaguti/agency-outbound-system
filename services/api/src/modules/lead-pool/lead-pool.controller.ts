import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateLeadPoolSnapshotDto } from "./dto/create-lead-pool-snapshot.dto";
import { LeadPoolService } from "./lead-pool.service";

@TenantScoped()
@PrincipalTypes("operator", "client")
@Controller("lead-pool")
export class LeadPoolController {
  constructor(private readonly leadPoolService: LeadPoolService) {}

  @Get("campaign/:campaignId")
  listByCampaign(@Param("campaignId") campaignId: string, @Query("limit") limit?: string) {
    return this.leadPoolService.listByCampaign(campaignId, limit ? Number(limit) : undefined);
  }

  @Post("snapshot")
  createSnapshot(@Body() dto: CreateLeadPoolSnapshotDto, @RequestContext() context: TenantRequestContext) {
    return this.leadPoolService.createSnapshot(dto, context);
  }
}
