import { ApiError } from "@/lib/errors/api-error";

export type MutationEvidence = {
  requestId?: string;
  eventId?: string;
  jobId?: string;
  entityId?: string;
};

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function readString(record: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.length > 0) {
      return value;
    }
  }
  return undefined;
}

export function getMutationEvidence(data: unknown, error?: unknown): MutationEvidence | null {
  const payload = asObject(data);
  const details = asObject(error instanceof ApiError ? error.details : undefined);

  const requestId =
    (error instanceof ApiError && error.requestId) ||
    readString(payload, "requestId") ||
    readString(details, "requestId");
  const eventId = readString(payload, "eventId", "id") || readString(details, "eventId");
  const jobId = readString(payload, "jobId") || readString(details, "jobId");
  const entityId =
    readString(payload, "entityId", "messageId", "handoffId", "suppressionId") || readString(details, "entityId");

  if (!requestId && !eventId && !jobId && !entityId) {
    return null;
  }

  return { requestId, eventId, jobId, entityId };
}

