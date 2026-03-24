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

export function RuntimeStatusGrid({ health }: { health: SystemHealthSnapshot | null }) {
  const runtimes = health?.runtimes;
  const runtimeRows = runtimes ? [runtimes.api, runtimes.worker, runtimes.scheduler] : [];

  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
      <h2 style={{ margin: 0 }}>Runtime services</h2>
      {runtimeRows.length === 0 ? <p style={{ margin: 0 }}>Runtime status unavailable.</p> : null}
      {runtimeRows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 8 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 640 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Service</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Last seen</th>
                <th style={{ textAlign: "left", padding: 8 }}>Stale threshold (ms)</th>
              </tr>
            </thead>
            <tbody>
              {runtimeRows.map((row) => (
                <tr key={row.service} style={{ borderTop: "1px solid #f3f4f6" }}>
                  <td style={{ padding: 8, textTransform: "uppercase" }}>{row.service}</td>
                  <td style={{ padding: 8 }}>
                    {badge(row.status)}
                  </td>
                  <td style={{ padding: 8 }}>{formatTime(row.lastSeenAt)}</td>
                  <td style={{ padding: 8 }}>{row.staleAfterMs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </article>
  );
}

