import type { PreflightRunDetail } from "@/features/system-operations/api/system-operations-api";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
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

export function PreflightRunPanel({
  latest,
  running,
  runError,
  onRun
}: {
  latest: PreflightRunDetail | null;
  running: boolean;
  runError: string | null;
  onRun: () => void;
}) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div>
          <h2 style={{ margin: 0 }}>Preflight execution</h2>
          <small>Run deterministic, side-effect-free readiness checks.</small>
        </div>
        <button type="button" onClick={onRun} disabled={running}>
          {running ? "Running…" : "Run preflight"}
        </button>
      </header>

      {runError ? (
        <div style={{ border: "1px solid #fecaca", borderRadius: 8, padding: 10, background: "#fef2f2", color: "#991b1b" }}>
          {runError}
        </div>
      ) : null}

      {!latest ? (
        <EmptyStatePanel
          state="awaiting_first_run"
          title="No completed preflight run yet"
          description="Operational readiness checks have not produced a completed run on this surface yet."
          whyNow="Preflight runs are operator/admin-triggered and this panel remains read-only until first completion."
          whatChangesNext="After the first completed run, status, request metadata, and warning/failure counts will appear here."
        />
      ) : null}

      {latest ? (
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {badge(latest.status)}
            <small>runId: {latest.runId}</small>
            <small>requestId: {latest.requestId ?? "n/a"}</small>
          </div>
          <small>
            Started: {formatTime(latest.startedAt)} · Completed: {formatTime(latest.completedAt)} · Checks: {latest.checks.length}
          </small>
          <small>
            Executed by: {latest.executedByEmail ?? latest.executedByUserId ?? "unknown"} · role: {latest.executedByRole ?? "unknown"} ·
            principal: {latest.principalType ?? "unknown"} · surface: {latest.requestedFromSurface ?? "unknown"}
          </small>
          <small>
            Warnings: {latest.warningCount ?? 0} · Failures: {latest.failureCount ?? 0}
          </small>
        </div>
      ) : null}
    </article>
  );
}

