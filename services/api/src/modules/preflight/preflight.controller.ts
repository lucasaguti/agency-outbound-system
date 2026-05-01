import { Controller, Get } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";

@Controller("preflight")
export class PreflightController {
  private readonly env = loadAppEnv();

  @Get()
  getPreflight() {
    const sendgrid = this.env.SENDGRID_API_KEY ? "READY" : "NOT_CONFIGURED";
    const openai = this.env.LLM_OPENAI_API_KEY ? "READY" : "NOT_CONFIGURED";
    const telegram = this.env.TELEGRAM_BOT_TOKEN && this.env.TELEGRAM_ALERT_CHAT_ID ? "READY" : "NOT_CONFIGURED";
    const degraded = [sendgrid, openai, telegram].some((state) => state === "NOT_CONFIGURED");

    return {
      status: degraded ? "DEGRADED" : "READY",
      providers: {
        sendgrid,
        openai,
        telegram
      },
      boot: {
        api: "UP",
        web: "UNKNOWN",
        worker: "UNKNOWN",
        scheduler: "UNKNOWN"
      },
      timestamp: new Date().toISOString()
    };
  }
}
