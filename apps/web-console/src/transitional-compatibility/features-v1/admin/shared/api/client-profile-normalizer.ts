import type { AdminAdapterRecord, ClientProfileAdapter } from "@/features/admin/shared/api/admin-adapter-types";

export type ClientProfileRecord = ClientProfileAdapter;

function readText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

export function computeClientProfileDisplayLabel(record: AdminAdapterRecord): string {
  return (
    readText(record.displayName) ??
    readText(record.offerSummary) ??
    readText(record.industryFocus) ??
    readText(record.timezone) ??
    `Profile ${readText(record.id) ?? "unknown"}`
  );
}

export function normalizeClientProfileRecord(record: AdminAdapterRecord): ClientProfileAdapter {
  const id = readText(record.id);
  return {
    ...record,
    id,
    displayName: readText(record.displayName),
    offerSummary: readText(record.offerSummary),
    industryFocus: readText(record.industryFocus),
    timezone: readText(record.timezone),
    readiness: readText(record.readiness),
    displayLabel: readText(record.displayLabel) ?? computeClientProfileDisplayLabel(record)
  };
}

