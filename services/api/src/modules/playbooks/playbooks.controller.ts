import { Body, Controller, Get, Post } from "@nestjs/common";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { PlaybooksService } from "./playbooks.service";

@Controller("playbooks")
export class PlaybooksController {
  constructor(private readonly playbooksService: PlaybooksService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.playbooksService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.playbooksService.writePlaceholder(dto, context);
  }
}
