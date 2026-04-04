import type { PreflightRunHistoryRecord } from "@/features/system-operations/api/system-operations-api";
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

export function PreflightHistoryTable({
  rows,
  selectedRunId,
  onSelectRun
}: {
  rows: PreflightRunHistoryRecord[];
  selectedRunId: string | null;
  onSelectRun: (runId: string) => void;
}) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
      <h2 style={{ margin: 0 }}>Recent preflight runs</h2>
      {rows.length === 0 ? (
        <EmptyStatePanel
          state="no_data_yet"
          title="No preflight history yet"
          description="No completed preflight runs are currently available in recent history."
          whyNow="History is populated only after a run completes and writes summary events."
          whatChangesNext="After any completed run, this table will show run-level statuses and selection actions."
        />
      ) : null}
      {rows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 8 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 880 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Run</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Started</th>
                <th style={{ textAlign: "left", padding: 8 }}>Completed</th>
                <th style={{ textAlign: "left", padding: 8 }}>Checks</th>
                <th style={{ textAlign: "left", padding: 8 }}>Request</th>
                <th style={{ textAlign: "left", padding: 8 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const selected = selectedRunId === row.runId;
                return (
                  <tr key={row.eventId} style={{ borderTop: "1px solid #f3f4f6", background: selected ? "#f9fafb" : "transparent" }}>
                    <td style={{ padding: 8 }}>
                      <div>{row.runId}</div>
                      <small>event:{row.eventId}</small>
                    </td>
                    <td style={{ padding: 8 }}>
                      {badge(row.status)}
                    </td>
                    <td style={{ padding: 8 }}>{formatTime(row.startedAt)}</td>
                    <td style={{ padding: 8 }}>{formatTime(row.completedAt)}</td>
                    <td style={{ padding: 8 }}>{row.checksCount}</td>
                    <td style={{ padding: 8 }}>{row.requestId ?? "n/a"}</td>
                    <td style={{ padding: 8 }}>
                      <button type="button" onClick={() => onSelectRun(row.runId)}>
                        {selected ? "Selected" : "View"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </article>
  );
}

