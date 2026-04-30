import { Injectable, UnauthorizedException } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import type { InboundParsePayload } from "./inbound-parse.types";

@Injectable()
export class InboundParseService {
  private readonly env = loadAppEnv();

  validateToken(token: string | undefined): void {
    const configured = this.env.SENDGRID_PARSE_WEBHOOK_TOKEN;
    if (!configured) {
      return;
    }

    if (!token || token !== configured) {
      throw new UnauthorizedException("Invalid inbound parse token");
    }
  }

  normalizePayload(body: Record<string, unknown>): InboundParsePayload {
    const first = (value: unknown): string | undefined => {
      if (Array.isArray(value)) {
        const candidate = value[0];
        return typeof candidate === "string" ? candidate : undefined;
      }
      return typeof value === "string" ? value : undefined;
    };

    const headers = first(body.headers);
    const inReplyTo = first(body.inReplyTo) ?? this.extractHeader(headers, "In-Reply-To");

    return {
      from: first(body.from) ?? "",
      to: first(body.to) ?? "",
      subject: first(body.subject),
      text: first(body.text),
      html: first(body.html),
      inReplyTo,
      providerMessageId: first(body["Message-Id"]) ?? this.extractHeader(headers, "Message-Id"),
      rawPayload: body
    };
  }

  private extractHeader(rawHeaders: string | undefined, key: string): string | undefined {
    if (!rawHeaders) return undefined;
    const line = rawHeaders
      .split(/\r?\n/)
      .find((entry) => entry.toLowerCase().startsWith(`${key.toLowerCase()}:`));
    if (!line) return undefined;
    return line.slice(line.indexOf(":") + 1).trim();
  }
}

