import { Body, Controller, Headers, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { Public } from "../../../common/decorators/public.decorator";
import { RepliesService } from "../../replies/replies.service";
import { InboundParseService } from "./inbound-parse/inbound-parse.service";
import { SendGridService } from "./sendgrid.service";

type RequestWithRawBody = Request & { rawBody?: Buffer };

@Controller("integrations/sendgrid")
export class SendGridController {
  constructor(
    private readonly sendGridService: SendGridService,
    private readonly inboundParseService: InboundParseService,
    private readonly repliesService: RepliesService
  ) {}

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

  @Public()
  @Post("inbound-parse")
  async handleInboundParse(
    @Headers("x-sendgrid-inbound-token") sendGridToken: string | undefined,
    @Headers("x-inbound-parse-token") inboundToken: string | undefined,
    @Headers("authorization") authorization: string | undefined,
    @Body() body: Record<string, unknown>
  ) {
    const bearer = authorization?.startsWith("Bearer ")
      ? authorization.slice("Bearer ".length).trim()
      : undefined;
    const bodyToken = typeof body.token === "string" ? body.token : undefined;
    const token = sendGridToken ?? inboundToken ?? bearer ?? bodyToken;

    this.inboundParseService.validateToken(token);
    const payload = this.inboundParseService.normalizePayload(body);
    return this.repliesService.processInboundReply(payload);
  }
}

