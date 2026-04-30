import { Body, Controller, Post } from "@nestjs/common";
import { IsOptional, IsString } from "class-validator";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { MessagesService } from "./messages.service";

class ManualSendMessageDto {
  @IsString()
  threadId!: string;

  @IsString()
  subject!: string;

  @IsString()
  body!: string;

  @IsOptional()
  @IsString()
  toEmailOverride?: string;
}

@PrincipalTypes("operator")
@Controller("messages")
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Post("manual-send")
  manualSend(@Body() dto: ManualSendMessageDto, @RequestContext() context: TenantRequestContext) {
    return this.messagesService.manualSend(dto, context);
  }
}
