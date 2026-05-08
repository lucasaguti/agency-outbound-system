import { BadRequestException, Injectable, UnauthorizedException } from "@nestjs/common";
import { createPublicKey, verify } from "node:crypto";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { loadAppEnv } from "@repo/config";
import {
  CampaignStatus,
  EventSource,
  MessageStatus,
  Prisma,
  SuppressionReason,
  SuppressionScope
} from "@repo/db";
import { PrismaService } from "@infra/prisma/prisma.service";
import { EventLedgerService } from "../../event-ledger/event-ledger.service";
import { NotificationsService } from "../../notifications/notifications.service";
import type {
  NormalizedProviderEventType,
  SendGridOutboundPayload,
  SendGridSendResult,
  SendGridWebhookEvent
} from "./sendgrid.types";

@Injectable()
export class SendGridService {
  private readonly env = loadAppEnv();

  private readonly webhookDedupeEnabled =
    (this.env as Record<string, unknown>).ENABLE_WEBHOOK_DEDUPE === true;

  private asString(value: unknown): string | undefined {
    return typeof value === "string" ? value : undefined;
  }

  private asNumber(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
  }

  private buildProviderEventIdempotencyKey(event: SendGridWebhookEvent): string {
    const customArgs = (event.custom_args ?? {}) as Record<string, unknown>;
    const explicitEventId = this.asString(customArgs.eventId) ?? this.asString(customArgs.sg_event_id);
    if (explicitEventId) {
      return `event-id:${explicitEventId}`;
    }

    const fingerprint = [
      event.event ?? "unknown",
      event.sg_message_id ?? "",
      event.message_id ?? "",
      String(event.timestamp ?? ""),
      event.email ?? ""
    ].join("|");

    return `fallback:${createHash("sha256").update(fingerprint).digest("hex")}`;
  }

  private async markWebhookEventProcessed(provider: string, idempotencyKey: string, payload: unknown): Promise<boolean> {
    if (!this.webhookDedupeEnabled) {
      return true;
    }

    const outcomeHash = createHash("sha256").update(JSON.stringify(payload ?? {})).digest("hex");
    try {
      await this.prismaService.client.$executeRawUnsafe(
        `INSERT INTO "WebhookEventDedupe" ("id", "provider", "idempotencyKey", "outcomeHash", "processedAt", "createdAt") VALUES ($1, $2, $3, $4, NOW(), NOW())`,
        randomUUID(),
        provider,
        idempotencyKey,
        outcomeHash
      );
      return true;
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? (error as { code?: string }).code : undefined;
      const message = error instanceof Error ? error.message : String(error);
      if (code === "P2002" || /unique|duplicate/i.test(message)) {
        return false;
      }
      throw error;
    }
  }

  constructor(
    private readonly prismaService: PrismaService,
    private readonly eventLedgerService: EventLedgerService,
    private readonly notificationsService: NotificationsService
  ) {}

  async sendOutboundEmail(payload: SendGridOutboundPayload): Promise<SendGridSendResult> {
    const key = this.env.SENDGRID_API_KEY?.trim();
    const allowMockDelivery = this.env.APP_ENV === "local" && (this.env as Record<string, unknown>).ALLOW_MOCK_EMAIL_DELIVERY === true;

    if (!key) {
      if (!allowMockDelivery) {
        return {
          accepted: false,
          statusCode: 503,
          reasonCode: "provider_config_missing",
          details: "SENDGRID_API_KEY is missing and local mock delivery is not enabled"
        };
      }
      return {
        accepted: true,
        providerMessageId: `mock-${Date.now()}`,
        statusCode: 202,
        details: "mock_delivery_enabled"
      };
    }

    if (!key.startsWith("SG.")) {
      return {
        accepted: false,
        statusCode: 503,
        reasonCode: "provider_config_invalid",
        details: "SENDGRID_API_KEY must start with SG."
      };
    }

    if (key.startsWith("SG.TEST")) {
      if (!allowMockDelivery || this.env.APP_ENV !== "local") {
        return {
          accepted: false,
          statusCode: 503,
          reasonCode: "mock_mode_forbidden",
          details: "Test SendGrid key is forbidden outside explicit local mock mode"
        };
      }
      return {
        accepted: true,
        providerMessageId: `mock-${Date.now()}`,
        statusCode: 202,
        details: "mock_delivery_enabled"
      };
    }

    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: payload.toEmail }],
            custom_args: payload.customArgs
          }
        ],
        from: {
          email: payload.fromEmail,
          ...(payload.fromName ? { name: payload.fromName } : {})
        },
        subject: payload.subject,
        content: [{ type: "text/plain", value: payload.textBody }]
      })
    });

    const providerMessageId = response.headers.get("x-message-id") ?? undefined;

    return {
      accepted: response.ok,
      providerMessageId,
      statusCode: response.status
    };
  }

  verifyWebhookSignature(signature: string | undefined, timestamp: string | undefined, rawBody: Buffer): void {
    if (!this.env.SENDGRID_EVENT_WEBHOOK_SIGNING_PUBLIC_KEY) {
      throw new UnauthorizedException("Missing SENDGRID_EVENT_WEBHOOK_SIGNING_PUBLIC_KEY");
    }

    if (!signature || !timestamp) {
      throw new UnauthorizedException("Missing SendGrid webhook signature headers");
    }

    const keyValue = this.env.SENDGRID_EVENT_WEBHOOK_SIGNING_PUBLIC_KEY.startsWith("file:")
      ? readFileSync(this.env.SENDGRID_EVENT_WEBHOOK_SIGNING_PUBLIC_KEY.slice("file:".length), "utf8")
      : this.env.SENDGRID_EVENT_WEBHOOK_SIGNING_PUBLIC_KEY;

    const signatureBuffer = Buffer.from(signature, "base64");
    const signedPayload = Buffer.concat([Buffer.from(timestamp, "utf8"), rawBody]);
    const publicKey = createPublicKey(keyValue);

    const valid = verify(null, signedPayload, publicKey, signatureBuffer);
    if (!valid) {
      throw new UnauthorizedException("Invalid SendGrid webhook signature");
    }
  }

  normalizeEventType(input: string): NormalizedProviderEventType {
    const value = input.toLowerCase();
    if (value === "processed") return "processed";
    if (value === "delivered") return "delivered";
    if (value === "bounce") return "bounce";
    if (value === "dropped") return "dropped";
    if (value === "deferred") return "deferred";
    if (value === "spamreport" || value === "complaint") return "complaint";
    return "unknown";
  }

  async processWebhookBatch(events: unknown): Promise<{ processed: number }> {
    if (!Array.isArray(events)) {
      throw new BadRequestException("SendGrid webhook payload must be an array");
    }

    let processed = 0;
    for (const item of events) {
      if (!item || typeof item !== "object") {
        continue;
      }

      const wasProcessed = await this.processSingleEvent(item as SendGridWebhookEvent);
      if (wasProcessed) {
        processed += 1;
      }
    }

    return { processed };
  }

  private async processSingleEvent(event: SendGridWebhookEvent): Promise<boolean> {
    const idempotencyKey = this.buildProviderEventIdempotencyKey(event);
    const deduped = await this.markWebhookEventProcessed("SENDGRID_EVENT", idempotencyKey, event);
    if (!deduped) {
      return false;
    }

    const normalizedType = this.normalizeEventType(event.event ?? "unknown");
    const customArgs = (event.custom_args ?? {}) as Record<string, unknown>;
    const messageIdFromArgs = typeof customArgs.messageId === "string" ? customArgs.messageId : undefined;

    const message = await this.findMessage({
      messageIdFromArgs,
      providerMessageId: event.sg_message_id,
      fallbackProviderMessageId: event.message_id
    });
    const resolvedMessageId = this.asString(message?.id);

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "message",
      entityId: resolvedMessageId ?? messageIdFromArgs ?? "unknown",
      eventType: `messages.provider_event_${normalizedType}`,
      eventSource: EventSource.SENDGRID_EVENT_WEBHOOK,
      normalizedPayload: {
        event,
        normalizedType,
        resolvedMessageId: resolvedMessageId ?? null
      }
    });

    if (!message || !resolvedMessageId) {
      return true;
    }

    const nextStatus = this.toMessageStatus(normalizedType);
    if (nextStatus) {
      await this.prismaService.client.message.update({
        where: { id: resolvedMessageId },
        data: { status: nextStatus }
      });
    }

    await this.writeDeliveryTruthEvent(resolvedMessageId, normalizedType, event);

    if (normalizedType === "bounce" || normalizedType === "complaint") {
      await this.handleSuppressionAndThresholds(resolvedMessageId, normalizedType, event);
    }

    return true;
  }

  private async findMessage(input: {
    messageIdFromArgs?: string;
    providerMessageId?: string;
    fallbackProviderMessageId?: string;
  }) {
    if (input.messageIdFromArgs) {
      const byId = await this.prismaService.client.message.findUnique({ where: { id: input.messageIdFromArgs } });
      if (byId) {
        return byId;
      }
    }

    const providerMessageId = input.providerMessageId ?? input.fallbackProviderMessageId;
    if (!providerMessageId) {
      return null;
    }

    return this.prismaService.client.message.findUnique({
      where: { providerMessageId }
    });
  }

  private toMessageStatus(type: NormalizedProviderEventType): MessageStatus | null {
    if (type === "processed") return MessageStatus.SENT;
    if (type === "delivered") return MessageStatus.DELIVERED;
    if (type === "bounce") return MessageStatus.BOUNCED;
    if (type === "dropped") return MessageStatus.DROPPED;
    if (type === "deferred") return MessageStatus.QUEUED;
    if (type === "complaint") return MessageStatus.FAILED;
    return null;
  }

  private async writeDeliveryTruthEvent(
    messageId: string,
    type: NormalizedProviderEventType,
    event: SendGridWebhookEvent
  ): Promise<void> {
    const eventTypeByKind: Record<NormalizedProviderEventType, string> = {
      processed: "messages.email_sent",
      delivered: "messages.email_delivered",
      bounce: "messages.email_bounced",
      dropped: "messages.email_dropped",
      deferred: "messages.email_deferred",
      complaint: "messages.email_complaint_received",
      unknown: "messages.email_provider_event_unknown"
    };

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "message",
      entityId: messageId,
      eventType: eventTypeByKind[type],
      eventSource: EventSource.SENDGRID_EVENT_WEBHOOK,
      normalizedPayload: {
        providerEvent: event.event,
        reason: event.reason,
        providerStatus: event.status,
        timestamp: event.timestamp
      }
    });
  }

  private async handleSuppressionAndThresholds(
    messageId: string,
    type: "bounce" | "complaint",
    event: SendGridWebhookEvent
  ): Promise<void> {
    const message = await this.prismaService.client.message.findUnique({
      where: { id: messageId },
      include: {
        thread: true,
        sendingIdentity: true
      }
    });

    if (!message?.thread || !message.sendingIdentity) {
      return;
    }

    const campaignId = this.asString(message.thread.campaignId);
    const clientId = this.asString(message.thread.clientId);
    const contactId = this.asString(message.thread.contactId);
    const sourceThreadId = this.asString(message.threadId);
    const sendingIdentityId = this.asString(message.sendingIdentityId);
    if (!campaignId || !clientId || !contactId || !sourceThreadId || !sendingIdentityId) return;

    const suppressionReason =
      type === "bounce" ? SuppressionReason.HARD_BOUNCE : SuppressionReason.SPAM_COMPLAINT;

    const existingSuppression = await this.prismaService.client.suppressionRecord.findFirst({
      where: {
        campaignId,
        contactId,
        reason: suppressionReason,
        sourceThreadId
      }
    });
    const existingSuppressionId = this.asString(existingSuppression?.id);

    if (existingSuppressionId) {
      await this.prismaService.client.suppressionRecord.update({
        where: { id: existingSuppressionId },
        data: {
          activeFlag: true,
          email: event.email,
          sourceCampaignId: campaignId
        }
      });
    } else {
      await this.prismaService.client.suppressionRecord.create({
        data: {
          scope: SuppressionScope.CAMPAIGN,
          clientId,
          campaignId,
          contactId,
          email: event.email,
          reason: suppressionReason,
          activeFlag: true,
          sourceCampaignId: campaignId,
          sourceThreadId
        }
      });
    }

    const totalAttempts = await this.prismaService.client.message.count({
      where: {
        thread: {
          campaignId
        },
        sendingIdentityId,
        status: {
          in: [MessageStatus.SENT, MessageStatus.DELIVERED, MessageStatus.BOUNCED, MessageStatus.DROPPED, MessageStatus.FAILED]
        }
      }
    });

    if (totalAttempts <= 0) {
      return;
    }

    if (type === "bounce") {
      const bounceCount = await this.prismaService.client.message.count({
        where: {
          thread: {
            campaignId
          },
          sendingIdentityId,
          status: MessageStatus.BOUNCED
        }
      });

      const threshold = this.asNumber(message.sendingIdentity.bounceThreshold) ?? 1;
      const ratio = bounceCount / totalAttempts;
      if (ratio >= threshold) {
        await this.autoPauseCampaign(campaignId, "bounce_spike", ratio, threshold);
      }
      return;
    }

    const complaintCount = await this.prismaService.client.suppressionRecord.count({
      where: {
        campaignId,
        reason: SuppressionReason.SPAM_COMPLAINT,
        activeFlag: true
      }
    });

    const threshold = this.asNumber(message.sendingIdentity.complaintThreshold) ?? 1;
    const ratio = complaintCount / totalAttempts;
    if (ratio >= threshold) {
      await this.autoPauseCampaign(campaignId, "complaint_spike", ratio, threshold);
    }
  }

  private async autoPauseCampaign(
    campaignId: string,
    reason: "bounce_spike" | "complaint_spike",
    ratio: number,
    threshold: number
  ): Promise<void> {
    const pausedCampaign = await this.prismaService.client.campaign.updateMany({
      where: {
        id: campaignId,
        status: CampaignStatus.ACTIVE
      },
      data: {
        status: CampaignStatus.PAUSED
      }
    });

    if (pausedCampaign.count <= 0) {
      return;
    }

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "campaign",
      entityId: campaignId,
      eventType: "campaigns.campaign_auto_paused",
      eventSource: EventSource.SYSTEM_RULE,
      normalizedPayload: {
        reason,
        observedRatio: ratio,
        threshold
      }
    });

    await this.notificationsService.notifyCampaignAutoPaused({
      campaignId,
      reason,
      observedRatio: ratio,
      threshold
    });
  }
}

