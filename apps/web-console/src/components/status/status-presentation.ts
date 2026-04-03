export type StatusTone = {
  fg: string;
  bg: string;
  border: string;
};

export type StatusSemanticCategory = "health" | "workflow" | "priority" | "default";

const TONES: Record<"positive" | "warning" | "danger" | "neutral" | "degraded", StatusTone> = {
  positive: { fg: "#166534", bg: "#f0fdf4", border: "#86efac" },
  warning: { fg: "#92400e", bg: "#fffbeb", border: "#fcd34d" },
  danger: { fg: "#991b1b", bg: "#fef2f2", border: "#fecaca" },
  neutral: { fg: "#334155", bg: "#f8fafc", border: "#cbd5e1" },
  degraded: { fg: "#9a3412", bg: "#fff7ed", border: "#fdba74" }
};

const HEALTH_TONE_MAP: Record<string, keyof typeof TONES> = {
  ok: "positive",
  healthy: "positive",
  up: "positive",
  warning: "warning",
  warn: "warning",
  degraded: "degraded",
  down: "danger",
  unhealthy: "danger"
};

const WORKFLOW_TONE_MAP: Record<string, keyof typeof TONES> = {
  approved: "positive",
  sendable: "positive",
  active: "positive",
  ready: "positive",
  success: "positive",
  passed: "positive",
  review_required: "warning",
  review: "warning",
  needs_review: "warning",
  watch: "warning",
  constrained: "warning",
  pending: "warning",
  queued: "warning",
  draft: "neutral",
  inactive: "neutral",
  archived: "neutral",
  paused: "neutral",
  blocked: "danger",
  rejected: "danger",
  suppressed: "danger",
  exhausted: "danger",
  failed: "danger",
  error: "danger"
};

const PRIORITY_TONE_MAP: Record<string, keyof typeof TONES> = {
  low: "neutral",
  medium: "warning",
  high: "warning",
  critical: "danger",
  urgent: "danger"
};

export function normalizeStatusToken(status: string | null | undefined): string {
  return String(status ?? "unknown").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function includesAny(token: string, words: string[]): boolean {
  return words.some((word) => token.includes(word));
}

export function inferStatusCategory(token: string): StatusSemanticCategory {
  if (includesAny(token, ["ok", "warn", "warning", "degraded", "down", "up", "health"])) {
    return "health";
  }
  if (includesAny(token, ["priority", "critical", "urgent", "high", "medium", "low"])) {
    return "priority";
  }
  if (
    includesAny(token, [
      "active",
      "ready",
      "draft",
      "blocked",
      "review",
      "suppressed",
      "approved",
      "rejected",
      "paused",
      "archived",
      "sendable",
      "queued"
    ])
  ) {
    return "workflow";
  }

  return "default";
}

function resolveTone(token: string, category: StatusSemanticCategory): StatusTone {
  const directMap =
    category === "health"
      ? HEALTH_TONE_MAP
      : category === "priority"
        ? PRIORITY_TONE_MAP
        : WORKFLOW_TONE_MAP;

  for (const [key, toneKey] of Object.entries(directMap)) {
    if (token.includes(key)) {
      return TONES[toneKey];
    }
  }

  return TONES.neutral;
}

export function getStatusPresentation(input: {
  status: string | null | undefined;
  category?: StatusSemanticCategory;
}): { label: string; token: string; category: StatusSemanticCategory; tone: StatusTone } {
  const label = String(input.status ?? "unknown");
  const token = normalizeStatusToken(input.status);
  const category = input.category ?? inferStatusCategory(token);
  return {
    label,
    token,
    category,
    tone: resolveTone(token, category)
  };
}

