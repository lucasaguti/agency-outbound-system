"use client";

import Link from "next/link";
import type { DashboardChangeItem } from "@/components/dashboard/dashboard-types";

export function RecentChangesPanel({ items, emptyLabel }: { items: DashboardChangeItem[]; emptyLabel: string }) {
  if (items.length === 0) {
    return <p style={{ margin: 0, color: "#4b5563" }}>{emptyLabel}</p>;
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      {items.map((item) => (
        <article key={item.id} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 10, background: "#ffffff", display: "grid", gap: 4 }}>
          <strong>{item.title}</strong>
          {item.subtitle ? <small style={{ color: "#4b5563" }}>{item.subtitle}</small> : null}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <small style={{ color: "#6b7280" }}>{item.timestamp ?? ""}</small>
            {item.href ? <Link href={item.href}>Open</Link> : null}
          </div>
        </article>
      ))}
    </div>
  );
}

