"use client";

import Link from "next/link";
import type { RelatedObjectItem } from "@/components/detail/detail-types";

export function RelatedObjectsPanel({ title, items, emptyLabel }: { title: string; items: RelatedObjectItem[]; emptyLabel: string }) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#ffffff", display: "grid", gap: 8 }}>
      <h2 style={{ margin: 0 }}>{title}</h2>
      {items.length === 0 ? <p style={{ margin: 0, color: "#4b5563" }}>{emptyLabel}</p> : null}
      {items.map((item, index) => (
        <article key={`${item.type}-${item.label}-${index}`} style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 10, display: "grid", gap: 4 }}>
          <small style={{ color: "#6b7280" }}>{item.type}</small>
          <strong>{item.label}</strong>
          {item.status ? <small>{item.status}</small> : null}
          <Link href={item.href}>Open</Link>
        </article>
      ))}
    </article>
  );
}

