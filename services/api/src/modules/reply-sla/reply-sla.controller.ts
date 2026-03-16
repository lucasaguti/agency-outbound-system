import { Body, Controller, Get, Post } from "@nestjs/common";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { ReplySlaService } from "./reply-sla.service";

@Controller("reply-sla")
export class ReplySlaController {
  constructor(private readonly replySlaService: ReplySlaService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.replySlaService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.replySlaService.writePlaceholder(dto, context);
  }
}
