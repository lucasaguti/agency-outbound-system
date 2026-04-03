"use client";

import Link from "next/link";
import type { DetailDependencyItem } from "@/components/detail/detail-types";

function statusTone(status: DetailDependencyItem["status"]) {
  if (status === "ok") return { border: "#bbf7d0", bg: "#f0fdf4", color: "#166534" };
  if (status === "warn") return { border: "#fde68a", bg: "#fffbeb", color: "#92400e" };
  if (status === "blocked") return { border: "#fecaca", bg: "#fef2f2", color: "#991b1b" };
  return { border: "#e5e7eb", bg: "#ffffff", color: "#111827" };
}

export function DependencyListCard({ title, items, emptyLabel }: { title: string; items: DetailDependencyItem[]; emptyLabel: string }) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#ffffff", display: "grid", gap: 8 }}>
      <h2 style={{ margin: 0 }}>{title}</h2>
      {items.length === 0 ? <p style={{ margin: 0, color: "#4b5563" }}>{emptyLabel}</p> : null}
      {items.map((item) => {
        const tone = statusTone(item.status);
        return (
          <article key={item.id} style={{ border: `1px solid ${tone.border}`, background: tone.bg, color: tone.color, borderRadius: 8, padding: 10, display: "grid", gap: 4 }}>
            <strong>{item.label}</strong>
            {item.details ? <small>{item.details}</small> : null}
            {item.href ? <Link href={item.href}>Open</Link> : null}
          </article>
        );
      })}
    </article>
  );
}

