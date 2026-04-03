"use client";

import type { OperatorQueueSavedView } from "@/features/operator-queues/queue-view-model";

const VIEWS: Array<{ key: OperatorQueueSavedView; label: string }> = [
  { key: "MINE", label: "Mine" },
  { key: "UNASSIGNED", label: "Unassigned" },
  { key: "OVERDUE", label: "Overdue" },
  { key: "TODAY", label: "Today" },
  { key: "HIGH_PRIORITY", label: "High priority" }
];

export function QueueSavedViews({
  active,
  onChange
}: {
  active: OperatorQueueSavedView;
  onChange: (view: OperatorQueueSavedView) => void;
}) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {VIEWS.map((view) => {
        const selected = view.key === active;
        return (
          <button
            key={view.key}
            type="button"
            onClick={() => onChange(view.key)}
            style={{
              border: `1px solid ${selected ? "#3b82f6" : "#d1d5db"}`,
              background: selected ? "#eff6ff" : "#ffffff",
              color: selected ? "#1d4ed8" : "#111827",
              borderRadius: 999,
              padding: "4px 10px",
              cursor: "pointer"
            }}
          >
            {view.label}
          </button>
        );
      })}
    </div>
  );
}

