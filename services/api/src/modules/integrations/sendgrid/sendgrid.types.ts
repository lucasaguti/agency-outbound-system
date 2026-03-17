export interface SendGridOutboundPayload {
  fromEmail: string;
  fromName?: string;
  toEmail: string;
  subject: string;
  textBody: string;
  customArgs: Record<string, string>;
}

export interface SendGridSendResult {
  accepted: boolean;
  providerMessageId?: string;
  statusCode: number;
}

export interface SendGridWebhookEvent {
  event: string;
  timestamp?: number;
  email?: string;
  sg_message_id?: string;
  message_id?: string;
  reason?: string;
  status?: string;
  custom_args?: Record<string, unknown>;
}

export type NormalizedProviderEventType =
  | "processed"
  | "delivered"
  | "bounce"
  | "dropped"
  | "deferred"
  | "complaint"
  | "unknown";

