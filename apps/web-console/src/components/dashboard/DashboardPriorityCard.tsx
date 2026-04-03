"use client";

import Link from "next/link";
import type { DashboardPriorityItem } from "@/components/dashboard/dashboard-types";

function toneStyles(status: DashboardPriorityItem["status"]) {
  if (status === "ok") return { border: "#bbf7d0", bg: "#f0fdf4", text: "#166534", dot: "#22c55e" };
  if (status === "warn") return { border: "#fde68a", bg: "#fffbeb", text: "#92400e", dot: "#f59e0b" };
  if (status === "degraded") return { border: "#fdba74", bg: "#fff7ed", text: "#9a3412", dot: "#f97316" };
  if (status === "down") return { border: "#fecaca", bg: "#fef2f2", text: "#991b1b", dot: "#ef4444" };
  return { border: "#e5e7eb", bg: "#ffffff", text: "#111827", dot: "#9ca3af" };
}

export function DashboardPriorityCard({ item }: { item: DashboardPriorityItem }) {
  const tone = toneStyles(item.status);
  return (
    <article style={{ border: `1px solid ${tone.border}`, borderRadius: 10, padding: 10, background: tone.bg, color: tone.text, display: "grid", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 8 }}>
        <div style={{ display: "grid", gap: 2 }}>
          <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: 999, background: tone.dot, display: "inline-block" }} />
            {item.title}
          </strong>
          {item.subtitle ? <small style={{ opacity: 0.9 }}>{item.subtitle}</small> : null}
        </div>
        {item.metric ? <small>{item.metric}</small> : null}
      </div>
      {item.dueAt ? <small>Due: {item.dueAt}</small> : null}
      <div>
        <Link href={item.href}>{item.actionLabel ?? "Open"}</Link>
      </div>
    </article>
  );
}

