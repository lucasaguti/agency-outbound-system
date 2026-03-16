import { Body, Controller, Get, Post } from "@nestjs/common";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { LeadQualificationService } from "./lead-qualification.service";

@Controller("lead-qualification")
export class LeadQualificationController {
  constructor(private readonly leadQualificationService: LeadQualificationService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.leadQualificationService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.leadQualificationService.writePlaceholder(dto, context);
  }
}
