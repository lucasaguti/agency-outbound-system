"use client";

import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  statusBadge,
  primaryAction,
  secondaryActions,
  metadataChips
}: {
  title: string;
  subtitle?: string;
  statusBadge?: ReactNode;
  primaryAction?: ReactNode;
  secondaryActions?: ReactNode;
  metadataChips?: ReactNode;
}) {
  return (
    <header
      style={{
        border: "1px solid #e5e7eb",
        borderRadius: 10,
        padding: 12,
        display: "grid",
        gap: 8,
        background: "#ffffff"
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "start", flexWrap: "wrap" }}>
        <div style={{ display: "grid", gap: 4 }}>
          <h1 style={{ margin: 0 }}>{title}</h1>
          {subtitle ? <p style={{ margin: 0, color: "#4b5563" }}>{subtitle}</p> : null}
        </div>
        <div style={{ display: "inline-flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {statusBadge}
          {secondaryActions}
          {primaryAction}
        </div>
      </div>
      {metadataChips ? <div style={{ display: "inline-flex", gap: 8, flexWrap: "wrap" }}>{metadataChips}</div> : null}
    </header>
  );
}

