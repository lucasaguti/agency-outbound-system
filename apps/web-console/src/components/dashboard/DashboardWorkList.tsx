"use client";

import type { DashboardPriorityItem } from "@/components/dashboard/dashboard-types";
import { DashboardPriorityCard } from "@/components/dashboard/DashboardPriorityCard";

export function DashboardWorkList({ items, emptyLabel }: { items: DashboardPriorityItem[]; emptyLabel: string }) {
  if (items.length === 0) {
    return <p style={{ margin: 0, color: "#4b5563" }}>{emptyLabel}</p>;
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      {items.map((item) => (
        <DashboardPriorityCard key={item.id} item={item} />
      ))}
    </div>
  );
}

