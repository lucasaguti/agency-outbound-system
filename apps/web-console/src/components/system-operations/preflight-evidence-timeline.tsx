import type { PreflightRunDetail } from "@/features/system-operations/api/system-operations-api";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { formatTime } from "./system-ops-shared";

export function PreflightEvidenceTimeline({ run }: { run: PreflightRunDetail | null }) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
      <h2 style={{ margin: 0 }}>Evidence timeline</h2>
      {!run ? (
        <EmptyStatePanel
          state="no_data_yet"
          title="No run selected"
          description="Select a preflight run to inspect evidence events and operational breadcrumbs."
          whyNow="Evidence timeline is bound to a specific run context."
          whatChangesNext="Once a run is selected, evidence events or run-specific empty/degraded states appear here."
        />
      ) : null}

      {run && run.evidence.length === 0 ? (
        <EmptyStatePanel
          state="degraded_dependency"
          title="No evidence events found for this run"
          description="The run exists, but evidence records were not found for timeline rendering."
          whyNow="Event ingestion or evidence write paths may be delayed or partially degraded."
          whatChangesNext="When evidence records are present, they appear as timestamped timeline events."
        />
      ) : null}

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

