"use client";

import type { OperatorQueueSavedView } from "@/features/operator-queues/queue-view-model";
import { QueueSavedViews } from "@/features/operator-queues/QueueSavedViews";

type PriorityFilter = "ALL" | "URGENT" | "HIGH" | "NORMAL";
type AssignmentFilter = "ALL" | "ASSIGNED" | "UNASSIGNED";

export function QueueFilterBar({
  savedView,
  onSavedViewChange,
  priority,
  onPriorityChange,
  assignment,
  onAssignmentChange,
  slaStatus,
  onSlaStatusChange,
  search,
  onSearchChange,
  onApply,
  loading
}: {
  savedView: OperatorQueueSavedView;
  onSavedViewChange: (view: OperatorQueueSavedView) => void;
  priority: PriorityFilter;
  onPriorityChange: (value: PriorityFilter) => void;
  assignment: AssignmentFilter;
  onAssignmentChange: (value: AssignmentFilter) => void;
  slaStatus: string;
  onSlaStatusChange: (value: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  onApply: () => void;
  loading: boolean;
}) {
  return (
    <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#ffffff", display: "grid", gap: 10 }}>
      <QueueSavedViews active={savedView} onChange={onSavedViewChange} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "end" }}>
        <label>
          Priority{" "}
          <select value={priority} onChange={(e) => onPriorityChange(e.target.value as PriorityFilter)}>
            <option value="ALL">All</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="NORMAL">Normal</option>
          </select>
        </label>

        <label>
          Assignment{" "}
          <select value={assignment} onChange={(e) => onAssignmentChange(e.target.value as AssignmentFilter)}>
            <option value="ALL">All</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="UNASSIGNED">Unassigned</option>
          </select>
        </label>

        <label>
          SLA status{" "}
          <select value={slaStatus} onChange={(e) => onSlaStatusChange(e.target.value)}>
            <option value="ALL">All</option>
            <option value="UNDER_SLA">UNDER_SLA</option>
            <option value="NEARING_BREACH">NEARING_BREACH</option>
            <option value="BREACHED">BREACHED</option>
          </select>
        </label>

        <label>
          Search{" "}
          <input value={search} onChange={(e) => onSearchChange(e.target.value)} placeholder="contact/account/campaign" />
        </label>

        <button type="button" onClick={onApply} disabled={loading}>
          {loading ? "Refreshing…" : "Apply"}
        </button>
      </div>
    </section>
  );
}

