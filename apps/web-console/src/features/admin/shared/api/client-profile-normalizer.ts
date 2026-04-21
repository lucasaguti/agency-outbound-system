export type ClientProfileRecord = Record<string, unknown>;

function readText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

export function computeClientProfileDisplayLabel(record: ClientProfileRecord): string {
  return (
    readText(record.displayName) ??
    readText(record.offerSummary) ??
    readText(record.industryFocus) ??
    readText(record.timezone) ??
    `Profile ${readText(record.id) ?? "unknown"}`
  );
}

export function normalizeClientProfileRecord(record: ClientProfileRecord): ClientProfileRecord {
  return {
    ...record,
    displayLabel: readText(record.displayLabel) ?? computeClientProfileDisplayLabel(record)
  };
}

