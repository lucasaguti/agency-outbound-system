import { Body, Controller, Get, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { SuppressionsService } from "./suppressions.service";

@PrincipalTypes("operator")
@Controller("suppressions")
export class SuppressionsController {
  constructor(private readonly suppressionsService: SuppressionsService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.suppressionsService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.suppressionsService.writePlaceholder(dto, context);
  }

  @Post("override")
  suppressionOverride(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.suppressionsService.override(dto, context);
  }
}
