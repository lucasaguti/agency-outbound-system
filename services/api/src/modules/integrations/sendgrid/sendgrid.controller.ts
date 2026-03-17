import { Body, Controller, Headers, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { Public } from "../../../common/decorators/public.decorator";
import { SendGridService } from "./sendgrid.service";

type RequestWithRawBody = Request & { rawBody?: Buffer };

@Controller("integrations/sendgrid")
export class SendGridController {
  constructor(private readonly sendGridService: SendGridService) {}

  @Public()
  @Post("event-webhook")
  async handleEventWebhook(
    @Req() request: RequestWithRawBody,
    @Headers("x-twilio-email-event-webhook-signature") signature: string | undefined,
    @Headers("x-twilio-email-event-webhook-timestamp") timestamp: string | undefined,
    @Body() body: unknown
  ) {
    this.sendGridService.verifyWebhookSignature(signature, timestamp, request.rawBody ?? Buffer.from("[]"));
    return this.sendGridService.processWebhookBatch(body);
  }
}

