"use client";

import type { ReactNode } from "react";

export function QueuePageHeader({
  title,
  description,
  count,
  action
}: {
  title: string;
  description: string;
  count: number;
  action?: ReactNode;
}) {
  return (
    <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <div>
        <h1 style={{ margin: 0 }}>{title}</h1>
        <p style={{ marginTop: 6, marginBottom: 0 }}>
          {description} · <strong>{count}</strong> item(s)
        </p>
      </div>
      {action}
    </header>
  );
}

