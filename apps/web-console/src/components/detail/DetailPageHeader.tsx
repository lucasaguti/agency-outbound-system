"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { DetailMetadataChip, DetailParentContextItem } from "@/components/detail/detail-types";

export function DetailPageHeader({
  title,
  objectLabel,
  statuses,
  parentContext,
  primaryAction,
  secondaryActions,
  metadata
}: {
  title: string;
  objectLabel: string;
  statuses?: string[];
  parentContext?: DetailParentContextItem[];
  primaryAction?: ReactNode;
  secondaryActions?: ReactNode;
  metadata?: DetailMetadataChip[];
}) {
  return (
    <header style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#ffffff", display: "grid", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 12, flexWrap: "wrap" }}>
        <div style={{ display: "grid", gap: 6 }}>
          <small style={{ color: "#6b7280" }}>{objectLabel}</small>
          <h1 style={{ margin: 0 }}>{title}</h1>
          {statuses?.length ? (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {statuses.map((status, index) => (
                <small key={`${status}-${index}`} style={{ border: "1px solid #d1d5db", borderRadius: 999, padding: "2px 8px", background: "#f9fafb" }}>
                  {status}
                </small>
              ))}
            </div>
          ) : null}
        </div>
        <div style={{ display: "grid", gap: 6, justifyItems: "end" }}>
          {primaryAction}
          {secondaryActions}
        </div>
      </div>

      {parentContext?.length ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {parentContext.map((item, index) => (
            <small key={`${item.label}-${index}`}>
              {item.label}: {item.href ? <Link href={item.href}>{item.value}</Link> : item.value}
            </small>
          ))}
        </div>
      ) : null}

      {metadata?.length ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {metadata.map((item, index) => (
            <small key={`${item.label}-${index}`} style={{ border: "1px solid #e5e7eb", borderRadius: 999, padding: "4px 8px", background: "#ffffff" }}>
              {item.label}: {item.value}
            </small>
          ))}
        </div>
      ) : null}
    </header>
  );
}

