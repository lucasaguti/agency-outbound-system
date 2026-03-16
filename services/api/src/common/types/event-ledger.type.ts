export interface NormalizedEventWriteInput {
  entityType: string;
  entityId: string;
  eventType: string;
  eventSource?:
    | "SENDGRID_EVENT_WEBHOOK"
    | "SENDGRID_INBOUND_PARSE"
    | "OPERATOR_ACTION"
    | "SYSTEM_RULE"
    | "SCHEDULED_JOB";
  normalizedPayload?: Record<string, unknown>;
  rawPayloadReference?: string;
}
