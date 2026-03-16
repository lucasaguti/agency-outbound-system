import { Body, Controller, Get, Post } from "@nestjs/common";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { RepliesService } from "./replies.service";

@Controller("replies")
export class RepliesController {
  constructor(private readonly repliesService: RepliesService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.repliesService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.repliesService.writePlaceholder(dto, context);
  }
}
