"use client";

import type { ReactNode } from "react";

export function DetailSummaryCard({
  title,
  children,
  action
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#ffffff", display: "grid", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        {action}
      </div>
      {children}
    </article>
  );
}

