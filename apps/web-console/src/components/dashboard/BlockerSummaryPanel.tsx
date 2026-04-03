"use client";

import Link from "next/link";
import type { DashboardPriorityItem } from "@/components/dashboard/dashboard-types";

export function BlockerSummaryPanel({ items, emptyLabel }: { items: DashboardPriorityItem[]; emptyLabel: string }) {
  if (items.length === 0) {
    return <p style={{ margin: 0, color: "#4b5563" }}>{emptyLabel}</p>;
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      {items.map((item) => (
        <article key={item.id} style={{ border: "1px solid #fecaca", borderRadius: 10, background: "#fef2f2", color: "#991b1b", padding: 10, display: "grid", gap: 6 }}>
          <strong>{item.title}</strong>
          {item.subtitle ? <small>{item.subtitle}</small> : null}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            {item.metric ? <small>{item.metric}</small> : <span />}
            <Link href={item.href} style={{ color: "#991b1b" }}>
              {item.actionLabel ?? "Open"}
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}

