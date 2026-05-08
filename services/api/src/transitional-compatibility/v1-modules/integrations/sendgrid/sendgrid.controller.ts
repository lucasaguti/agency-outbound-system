import { Body, Controller, Headers, InternalServerErrorException, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { Public } from "@common/decorators/public.decorator";
import { RepliesService } from "../../replies/replies.service";
import { InboundParseService } from "./inbound-parse/inbound-parse.service";
import { SendGridService } from "./sendgrid.service";

type RequestWithRawBody = Request & { rawBody?: Buffer };

function logWebhookEvent(event: string, payload: Record<string, unknown>) {
  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify({
      service: "api",
      event,
      timestamp: new Date().toISOString(),
      ...payload
    })
  );
}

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
    const requestId = request.header("x-request-id") ?? null;
    const candidateSize = Array.isArray(body) ? body.length : null;
    try {
      if (!request.rawBody) {
        logWebhookEvent("sendgrid_event_webhook_misconfigured", {
          requestId,
          reason: "raw_body_missing"
        });
        throw new InternalServerErrorException("Webhook raw body is not configured");
      }

      this.sendGridService.verifyWebhookSignature(signature, timestamp, request.rawBody);
      const result = await this.sendGridService.processWebhookBatch(body);
      logWebhookEvent("sendgrid_event_webhook_processed", {
        requestId,
        candidateSize,
        processed: result.processed
      });
      return result;
    } catch (error) {
      logWebhookEvent("sendgrid_event_webhook_failed", {
        requestId,
        candidateSize,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  @Public()
  @Post("inbound-parse")
  async handleInboundParse(
    @Req() request: Request,
    @Headers("x-sendgrid-inbound-token") sendGridToken: string | undefined,
    @Headers("x-inbound-parse-token") inboundToken: string | undefined,
    @Headers("authorization") authorization: string | undefined,
    @Body() body: Record<string, unknown>
  ) {
    const requestId = request.header("x-request-id") ?? null;
    const bearer = authorization?.startsWith("Bearer ")
      ? authorization.slice("Bearer ".length).trim()
      : undefined;
    const bodyToken = typeof body.token === "string" ? body.token : undefined;
    const token = sendGridToken ?? inboundToken ?? bearer ?? bodyToken;

    try {
      this.inboundParseService.validateToken(token);
      const payload = this.inboundParseService.normalizePayload(body);
      const result = await this.repliesService.processInboundReply(payload);
      logWebhookEvent("sendgrid_inbound_parse_processed", {
        requestId,
        replyId: result.replyId,
        threadId: result.threadId
      });
      return result;
    } catch (error) {
      logWebhookEvent("sendgrid_inbound_parse_failed", {
        requestId,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }
}

