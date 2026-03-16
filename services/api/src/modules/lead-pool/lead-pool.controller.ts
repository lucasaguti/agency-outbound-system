import { Body, Controller, Get, Post } from "@nestjs/common";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { LeadPoolService } from "./lead-pool.service";

@Controller("lead-pool")
export class LeadPoolController {
  constructor(private readonly leadPoolService: LeadPoolService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.leadPoolService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.leadPoolService.writePlaceholder(dto, context);
  }
}
