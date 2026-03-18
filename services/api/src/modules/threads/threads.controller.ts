import { Controller, Get, Param, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { ThreadsService } from "./threads.service";

@PrincipalTypes("operator", "client")
@Controller("threads")
export class ThreadsController {
  constructor(private readonly threadsService: ThreadsService) {}

  @Get("queue")
  listQueue(@RequestContext() context: TenantRequestContext) {
    return this.threadsService.listQueue(context);
  }

  @Get(":threadId")
  getThreadDetail(@Param("threadId") threadId: string, @RequestContext() context: TenantRequestContext) {
    return this.threadsService.getThreadDetail(threadId, context);
  }

  @PrincipalTypes("operator")
  @Post(":threadId/takeover")
  takeoverThread(@Param("threadId") threadId: string, @RequestContext() context: TenantRequestContext) {
    return this.threadsService.takeoverThread(threadId, context);
  }
}
