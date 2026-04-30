export interface InboundParsePayload {
  from: string;
  to: string;
  subject?: string;
  text?: string;
  html?: string;
  inReplyTo?: string;
  providerMessageId?: string;
  rawPayload?: Record<string, unknown>;
}

