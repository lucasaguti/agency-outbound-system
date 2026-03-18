import { Injectable, Logger } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";

type NotificationContext = Record<string, unknown>;

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly env = loadAppEnv();

  async notifyInboundReplyReceived(context: NotificationContext) {
    return this.sendTelegram("Inbound reply received", context);
  }

  async notifyReplySlaNearingBreach(context: NotificationContext) {
    return this.sendTelegram("Reply SLA nearing breach", context);
  }

  async notifyReplySlaBreached(context: NotificationContext) {
    return this.sendTelegram("Reply SLA breached", context);
  }

  async notifyCampaignAutoPaused(context: NotificationContext) {
    return this.sendTelegram("Campaign auto-paused", context);
  }

  async notifySendingIdentityFailure(context: NotificationContext) {
    return this.sendTelegram("Sending identity failure", context);
  }

  async notifyWeeklyReportFailure(context: NotificationContext) {
    return this.sendTelegram("Weekly report failure", context);
  }

  private async sendTelegram(title: string, context: NotificationContext) {
    const token = this.env.TELEGRAM_BOT_TOKEN?.trim();
    const chatId = this.env.TELEGRAM_ALERT_CHAT_ID?.trim();

    if (!token || !chatId) {
      this.logger.warn(
        JSON.stringify({
          message: "telegram_notification_skipped",
          reason: "missing_telegram_credentials",
          title,
          context
        })
      );
      return { delivered: false, reason: "missing_telegram_credentials" } as const;
    }

    const text = this.formatMessage(title, context);
    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chat_id: chatId,
          text
        })
      });

      if (!response.ok) {
        this.logger.warn(
          JSON.stringify({
            message: "telegram_notification_failed",
            title,
            statusCode: response.status,
            context
          })
        );
        return { delivered: false, reason: `telegram_http_${response.status}` } as const;
      }

      return { delivered: true } as const;
    } catch (error) {
      this.logger.warn(
        JSON.stringify({
          message: "telegram_notification_exception",
          title,
          context,
          error: error instanceof Error ? error.message : String(error)
        })
      );
      return { delivered: false, reason: "telegram_exception" } as const;
    }
  }

  private formatMessage(title: string, context: NotificationContext) {
    const lines = [
      `⚠️ ${title}`,
      `time=${new Date().toISOString()}`,
      ...Object.entries(context).map(([key, value]) => `${key}=${this.stringifyValue(value)}`)
    ];
    return lines.join("\n");
  }

  private stringifyValue(value: unknown) {
    if (value === null || value === undefined) {
      return "null";
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
}

