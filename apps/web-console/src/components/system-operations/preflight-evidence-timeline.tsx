import type { PreflightRunDetail } from "@/features/system-operations/api/system-operations-api";
import { formatTime } from "./system-ops-shared";

export function PreflightEvidenceTimeline({ run }: { run: PreflightRunDetail | null }) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
      <h2 style={{ margin: 0 }}>Evidence timeline</h2>
      {!run ? <p style={{ margin: 0 }}>Select a run to inspect evidence events.</p> : null}

      {run && run.evidence.length === 0 ? <p style={{ margin: 0 }}>No evidence events found for this run.</p> : null}

      {run && run.evidence.length > 0 ? (
        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>
          {run.evidence.map((event) => (
            <li key={event.eventId}>
              {formatTime(event.timestamp)} · {event.eventType} · eventId:{event.eventId}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

