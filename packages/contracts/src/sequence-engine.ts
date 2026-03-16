const WEEKDAY_SET = new Set([
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY"
]);

function resolveFormatter(timezone: string) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: timezone
    });
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC"
    });
  }
}

export interface SequenceStepDefinition {
  stepNumber: number;
  stepType?: string;
  waitDays?: number;
}

export interface ComputeNextSendAtInput {
  from: Date;
  recipientTimezone?: string | null;
  allowedSendDays?: string[];
  sendWindowStartLocal?: string | null;
  sendWindowEndLocal?: string | null;
}

export function normalizeAllowedSendDays(days: string[] | undefined | null): string[] {
  if (!days?.length) {
    return ["TUESDAY", "WEDNESDAY", "THURSDAY"];
  }

  const normalized = days
    .map((day) => day.trim().toUpperCase())
    .filter((day) => WEEKDAY_SET.has(day));

  return normalized.length > 0 ? normalized : ["TUESDAY", "WEDNESDAY", "THURSDAY"];
}

export function resolveLocalWindow(start: string | null | undefined, end: string | null | undefined): {
  start: string;
  end: string;
} {
  const safeStart = /^\d{2}:\d{2}$/.test(start ?? "") ? (start as string) : "09:00";
  const safeEnd = /^\d{2}:\d{2}$/.test(end ?? "") ? (end as string) : "17:00";
  return {
    start: safeStart,
    end: safeEnd
  };
}

export function computeNextSendAt(input: ComputeNextSendAtInput): Date {
  const timezone = input.recipientTimezone?.trim() || "UTC";
  const formatter = resolveFormatter(timezone);
  const allowedDays = new Set(normalizeAllowedSendDays(input.allowedSendDays));
  const window = resolveLocalWindow(input.sendWindowStartLocal, input.sendWindowEndLocal);
  const [startHourRaw, startMinuteRaw] = window.start.split(":").map((value) => Number(value));
  const [endHourRaw, endMinuteRaw] = window.end.split(":").map((value) => Number(value));
  const startHour = startHourRaw ?? 9;
  const startMinute = startMinuteRaw ?? 0;
  const endHour = endHourRaw ?? 17;
  const endMinute = endMinuteRaw ?? 0;

  let cursor = new Date(input.from);
  cursor.setSeconds(0, 0);

  for (let i = 0; i < 60 * 24 * 21; i += 1) {
    const parts = formatter
      .formatToParts(cursor)
      .reduce<Record<string, string>>((acc, part) => {
        if (part.type !== "literal") {
          acc[part.type] = part.value;
        }
        return acc;
      }, {});

    const weekday = (parts.weekday ?? "").toUpperCase();
    const hour = Number(parts.hour ?? "0");
    const minute = Number(parts.minute ?? "0");
    const minuteOfDay = hour * 60 + minute;
    const windowStart = startHour * 60 + startMinute;
    const windowEnd = endHour * 60 + endMinute;

    if (allowedDays.has(weekday) && minuteOfDay >= windowStart && minuteOfDay <= windowEnd) {
      return cursor;
    }

    cursor = new Date(cursor.getTime() + 60_000);
  }

  return new Date(input.from.getTime() + 24 * 60 * 60 * 1000);
}

export function parseStepDefinitions(input: unknown): SequenceStepDefinition[] {
  if (!Array.isArray(input)) {
    return [];
  }

  return input
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .map((item) => ({
      stepNumber: Number(item.stepNumber ?? 0),
      stepType: typeof item.stepType === "string" ? item.stepType : undefined,
      waitDays: Number(item.waitDays ?? 0)
    }))
    .filter((step) => Number.isFinite(step.stepNumber) && step.stepNumber > 0)
    .sort((a, b) => a.stepNumber - b.stepNumber);
}

export function resolveWaitDaysForStep(stepDefinitions: SequenceStepDefinition[], stepNumber: number): number {
  const step = stepDefinitions.find((entry) => entry.stepNumber === stepNumber);
  if (!step || !Number.isFinite(step.waitDays)) {
    return 0;
  }
  return Math.max(0, Math.floor(step.waitDays ?? 0));
}

