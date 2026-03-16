import { Body, Controller, Get, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { MessagesService } from "./messages.service";

@PrincipalTypes("operator")
@Controller("messages")
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.messagesService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.messagesService.writePlaceholder(dto, context);
  }

  @Post("manual-send-override")
  manualSendOverride(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.messagesService.manualSendOverride(dto, context);
  }
}
