"use client";

import type { ReactNode } from "react";

export function DashboardSection({
  title,
  description,
  action,
  children
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#ffffff", display: "grid", gap: 10 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 12, flexWrap: "wrap" }}>
        <div style={{ display: "grid", gap: 4 }}>
          <h2 style={{ margin: 0 }}>{title}</h2>
          {description ? <small style={{ color: "#4b5563" }}>{description}</small> : null}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

