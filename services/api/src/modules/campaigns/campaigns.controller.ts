import { Body, Controller, Get, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CampaignsService } from "./campaigns.service";

@TenantScoped()
@PrincipalTypes("operator", "client")
@Controller("campaigns")
export class CampaignsController {
  constructor(private readonly campaignsService: CampaignsService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.campaignsService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.campaignsService.writePlaceholder(dto, context);
  }

  @PrincipalTypes("operator")
  @Roles("ADMIN")
  @Post("freeze-override")
  freezeOverride(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.campaignsService.freezeOverride(dto, context);
  }
}
