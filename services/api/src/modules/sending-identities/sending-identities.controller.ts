import { Body, Controller, Get, Post } from "@nestjs/common";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { SendingIdentitiesService } from "./sending-identities.service";

@Controller("sending-identities")
export class SendingIdentitiesController {
  constructor(private readonly sendingIdentitiesService: SendingIdentitiesService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.sendingIdentitiesService.getPlaceholder();
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.sendingIdentitiesService.writePlaceholder(dto, context);
  }
}
