import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { ClearSuppressionDto } from "./dto/clear-suppression.dto";
import { CreateSuppressionDto } from "./dto/create-suppression.dto";
import { UpdateSuppressionDto } from "./dto/update-suppression.dto";
import { SuppressionsService } from "./suppressions.service";

@TenantScoped()
@PrincipalTypes("operator")
@Controller("suppressions")
export class SuppressionsController {
  constructor(private readonly suppressionsService: SuppressionsService) {}

  @Get()
  listSuppressions(
    @Query("scope") scope?: string,
    @Query("clientId") clientId?: string,
    @Query("campaignId") campaignId?: string,
    @Query("contactId") contactId?: string,
    @Query("email") email?: string,
    @Query("activeFlag") activeFlag?: string
  ) {
    return this.suppressionsService.listSuppressions({
      scope,
      clientId,
      campaignId,
      contactId,
      email,
      activeFlag
    });
  }

  @Get(":suppressionId")
  getSuppression(@Param("suppressionId") suppressionId: string) {
    return this.suppressionsService.getSuppression(suppressionId);
  }

  @Post()
  createSuppression(@Body() dto: CreateSuppressionDto, @RequestContext() context: TenantRequestContext) {
    return this.suppressionsService.createSuppression(dto, context);
  }

  @Patch(":suppressionId")
  updateSuppression(
    @Param("suppressionId") suppressionId: string,
    @Body() dto: UpdateSuppressionDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.suppressionsService.updateSuppression(suppressionId, dto, context);
  }

  @Post(":suppressionId/clear")
  clearSuppression(
    @Param("suppressionId") suppressionId: string,
    @Body() dto: ClearSuppressionDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.suppressionsService.clearSuppression(suppressionId, dto, context);
  }

  @Delete(":suppressionId")
  deleteSuppression(@Param("suppressionId") suppressionId: string, @RequestContext() context: TenantRequestContext) {
    return this.suppressionsService.deleteSuppression(suppressionId, context);
  }
}
