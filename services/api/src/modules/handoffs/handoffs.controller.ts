import { Body, Controller, Get, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { HandoffsService } from "./handoffs.service";

@PrincipalTypes("operator")
@Controller("handoffs")
export class HandoffsController {
  constructor(private readonly handoffsService: HandoffsService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.handoffsService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.handoffsService.writePlaceholder(dto, context);
  }

  @Post("qualification-override")
  qualificationOverride(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.handoffsService.qualificationOverride(dto, context);
  }
}
