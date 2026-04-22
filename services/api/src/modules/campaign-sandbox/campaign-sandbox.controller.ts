import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CampaignSandboxService } from "./campaign-sandbox.service";
import { CreateCampaignSandboxSessionDto } from "./dto/create-campaign-sandbox-session.dto";
import { StartCampaignSandboxSessionDto } from "./dto/start-campaign-sandbox-session.dto";

@TenantScoped()
@PrincipalTypes("operator", "client")
@Controller("campaign-sandbox-sessions")
export class CampaignSandboxController {
  constructor(private readonly campaignSandboxService: CampaignSandboxService) {}

  @Get()
  listSessions(
    @Query("campaignId") campaignId: string | undefined,
    @Query("limit") limit: string | undefined,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.campaignSandboxService.listSessions(
      {
        campaignId,
        limit: limit ? Number(limit) : undefined
      },
      context
    );
  }

  @Get(":sessionId")
  getSession(@Param("sessionId") sessionId: string, @RequestContext() context: TenantRequestContext) {
    return this.campaignSandboxService.getSession(sessionId, context);
  }

  @Post()
  createSession(@Body() dto: CreateCampaignSandboxSessionDto, @RequestContext() context: TenantRequestContext) {
    return this.campaignSandboxService.createSession(dto, context);
  }

  @Post(":sessionId/start")
  startSession(
    @Param("sessionId") sessionId: string,
    @Body() dto: StartCampaignSandboxSessionDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.campaignSandboxService.startSession(sessionId, dto, context);
  }
}
