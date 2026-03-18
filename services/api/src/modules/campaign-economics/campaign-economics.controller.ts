import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CampaignEconomicsService } from "./campaign-economics.service";

@TenantScoped()
@PrincipalTypes("operator", "client")
@Controller("campaign-economics")
export class CampaignEconomicsController {
  constructor(private readonly campaignEconomicsService: CampaignEconomicsService) {}

  @Get("campaign/:campaignId")
  listByCampaign(
    @Param("campaignId") campaignId: string,
    @Query("limit") limit: string | undefined,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.campaignEconomicsService.listByCampaign(campaignId, context, limit ? Number(limit) : undefined);
  }

  @Get(":snapshotId")
  getSnapshot(@Param("snapshotId") snapshotId: string, @RequestContext() context: TenantRequestContext) {
    return this.campaignEconomicsService.getSnapshot(snapshotId, context);
  }

  @Post("snapshot")
  generateSnapshot(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    const payload = (dto.payload ?? {}) as Record<string, unknown>;
    return this.campaignEconomicsService.generateSnapshot(
      {
        campaignId: String(payload.campaignId ?? ""),
        periodStart: typeof payload.periodStart === "string" ? payload.periodStart : undefined,
        periodEnd: typeof payload.periodEnd === "string" ? payload.periodEnd : undefined,
        dryRun: Boolean(payload.dryRun)
      },
      context
    );
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.campaignEconomicsService.writePlaceholder(dto, context);
  }
}
