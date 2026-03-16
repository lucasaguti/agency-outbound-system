import { Body, Controller, Get, Post } from "@nestjs/common";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { SequenceEnrollmentsService } from "./sequence-enrollments.service";

@Controller("sequence-enrollments")
export class SequenceEnrollmentsController {
  constructor(private readonly sequenceEnrollmentsService: SequenceEnrollmentsService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.sequenceEnrollmentsService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.sequenceEnrollmentsService.writePlaceholder(dto, context);
  }
}
