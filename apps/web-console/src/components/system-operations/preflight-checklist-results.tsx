import type { PreflightRunDetail } from "@/features/system-operations/api/system-operations-api";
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

export function PreflightChecklistResults({ run }: { run: PreflightRunDetail | null }) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
      <h2 style={{ margin: 0 }}>Checklist results</h2>
      {!run ? <p style={{ margin: 0 }}>Select a run to inspect checks.</p> : null}
      {run ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 8 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Check</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Observed</th>
                <th style={{ textAlign: "left", padding: 8 }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {run.checks.map((check) => (
                <tr key={check.checkKey} style={{ borderTop: "1px solid #f3f4f6" }}>
                  <td style={{ padding: 8 }}>
                    <div>{check.label}</div>
                    <small>{check.checkKey}</small>
                  </td>
                  <td style={{ padding: 8 }}>
                    {badge(check.status)}
                  </td>
                  <td style={{ padding: 8 }}>{formatTime(check.observedAt)}</td>
                  <td style={{ padding: 8 }}>{check.details ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </article>
  );
}

