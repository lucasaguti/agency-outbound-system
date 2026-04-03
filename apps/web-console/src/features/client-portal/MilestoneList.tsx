"use client";

import Link from "next/link";

export type MilestoneItem = {
  id: string;
  label: string;
  description: string;
  timestamp: string;
  href: string;
};

export function MilestoneList({ items, emptyLabel }: { items: MilestoneItem[]; emptyLabel: string }) {
  if (items.length === 0) {
    return <p style={{ margin: 0, color: "#6b7280" }}>{emptyLabel}</p>;
  }

  return (
    <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
      {items.map((item) => (
        <li key={item.id}>
          <div>
            <strong>{item.label}</strong>
          </div>
          <div style={{ color: "#4b5563" }}>{item.description}</div>
          <small style={{ color: "#6b7280" }}>{item.timestamp}</small>
          <div>
            <Link href={item.href}>Open</Link>
          </div>
        </li>
      ))}
    </ul>
  );
}

