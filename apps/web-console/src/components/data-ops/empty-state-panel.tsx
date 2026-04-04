"use client";

export type OperationalStateKind =
  | "no_data_yet"
  | "awaiting_first_run"
  | "read_only_canary"
  | "feature_not_enabled"
  | "degraded_dependency"
  | "insufficient_permissions";

function paletteForState(state?: OperationalStateKind): { border: string; background: string; badgeBg: string; badgeFg: string } {
  if (state === "degraded_dependency") {
    return { border: "#f59e0b", background: "#fffbeb", badgeBg: "#fef3c7", badgeFg: "#92400e" };
  }
  if (state === "insufficient_permissions") {
    return { border: "#fda4af", background: "#fff1f2", badgeBg: "#ffe4e6", badgeFg: "#9f1239" };
  }
  if (state === "read_only_canary") {
    return { border: "#c4b5fd", background: "#f5f3ff", badgeBg: "#ede9fe", badgeFg: "#5b21b6" };
  }
  if (state === "feature_not_enabled") {
    return { border: "#93c5fd", background: "#eff6ff", badgeBg: "#dbeafe", badgeFg: "#1d4ed8" };
  }
  return { border: "#cbd5e1", background: "#f8fafc", badgeBg: "#e2e8f0", badgeFg: "#334155" };
}

function defaultLabelForState(state?: OperationalStateKind): string | null {
  if (!state) return null;
  return state.replaceAll("_", " ");
}

export function EmptyStatePanel({
  title,
  description,
  state,
  whyNow,
  whatChangesNext,
  nextSteps
}: {
  title: string;
  description: string;
  state?: OperationalStateKind;
  whyNow?: string;
  whatChangesNext?: string;
  nextSteps?: string[];
}) {
  const palette = paletteForState(state);
  const badge = defaultLabelForState(state);
  return (
    <article style={{ border: `1px dashed ${palette.border}`, borderRadius: 10, padding: 14, background: palette.background, display: "grid", gap: 8 }}>
      {badge ? (
        <small
          style={{
            display: "inline-flex",
            width: "fit-content",
            borderRadius: 999,
            padding: "2px 8px",
            background: palette.badgeBg,
            color: palette.badgeFg,
            textTransform: "uppercase",
            letterSpacing: 0.3,
            fontWeight: 600
          }}
        >
          {badge}
        </small>
      ) : null}
      <h2 style={{ marginTop: 0, marginBottom: 6, fontSize: 16 }}>{title}</h2>
      <p style={{ margin: 0, color: "#334155" }}>{description}</p>
      {whyNow ? <p style={{ margin: 0, color: "#475569" }}><strong>Why now:</strong> {whyNow}</p> : null}
      {whatChangesNext ? <p style={{ margin: 0, color: "#475569" }}><strong>What changes next:</strong> {whatChangesNext}</p> : null}
      {nextSteps && nextSteps.length > 0 ? (
        <ul style={{ margin: 0, paddingLeft: 18, color: "#334155", display: "grid", gap: 4 }}>
          {nextSteps.map((step, index) => (
            <li key={`${state ?? "empty"}-${index}`}>{step}</li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

