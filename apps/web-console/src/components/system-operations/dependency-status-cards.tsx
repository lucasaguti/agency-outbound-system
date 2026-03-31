import type { SystemHealthSnapshot } from "@/features/system-operations/api/system-operations-api";
import { formatTime, toneForStatus } from "./system-ops-shared";

function badge(status: string) {
  const tone = toneForStatus(status);
  const palette =
    tone === "ok"
      ? { color: "#065f46", background: "#ecfdf5", border: "#a7f3d0" }
      : tone === "warn"
        ? { color: "#92400e", background: "#fffbeb", border: "#fcd34d" }
        : tone === "bad"
          ? { color: "#991b1b", background: "#fef2f2", border: "#fecaca" }
          : { color: "#374151", background: "#f3f4f6", border: "#d1d5db" };

  return (
    <span
      style={{
        display: "inline-flex",
        border: `1px solid ${palette.border}`,
        background: palette.background,
        color: palette.color,
        borderRadius: 999,
        padding: "2px 8px",
        fontSize: 12,
        fontWeight: 600
      }}
    >
      {status}
    </span>
  );
}

export function DependencyStatusCards({ health }: { health: SystemHealthSnapshot | null }) {
  const dependencies = health?.dependencies ?? {};
  const names = Object.keys(dependencies);
  const weeklyReports = health?.weeklyReports;

  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <h2 style={{ margin: 0 }}>Dependency health</h2>
        {badge(health?.status ?? "unknown")}
      </header>

      {names.length === 0 ? <p style={{ margin: 0 }}>Dependency snapshot unavailable.</p> : null}

      {names.length > 0 ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(220px,1fr))", gap: 10 }}>
          {names.map((name) => {
            const record = dependencies[name];
            return (
              <section key={name} style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, display: "grid", gap: 6 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong style={{ textTransform: "capitalize" }}>{name}</strong>
                  {badge(record?.ok ? "ok" : "failed")}
                </div>
                <small>Observed: {formatTime(record?.observedAt)}</small>
                {record?.details ? <small>Details: {record.details}</small> : null}
              </section>
            );
          })}
        </div>
      ) : null}

      {weeklyReports ? (
        <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, display: "grid", gap: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <strong>weekly reports</strong>
            {badge(weeklyReports.status === "ok" ? "ok" : "warn")}
          </div>
          <small>Queue depth: {weeklyReports.queueDepth}</small>
          <small>
            Last scheduled success: {weeklyReports.lastScheduledSuccessAt ? formatTime(weeklyReports.lastScheduledSuccessAt) : "none"}
          </small>
          <small>
            Last scheduled failure: {weeklyReports.lastScheduledFailureAt ? formatTime(weeklyReports.lastScheduledFailureAt) : "none"}
          </small>
          <small>Stale window: {weeklyReports.staleWindowDetected ? "detected" : "clear"}</small>
        </section>
      ) : null}
    </article>
  );
}

