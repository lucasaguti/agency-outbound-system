"use client";

import Link from "next/link";
import type { NextActionItem } from "@/components/detail/detail-types";

export function NextActionPanel({
  primary,
  secondary,
  emptyLabel
}: {
  primary?: NextActionItem | null;
  secondary?: NextActionItem[];
  emptyLabel: string;
}) {
  if (!primary) {
    return (
      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#ffffff" }}>
        <h2 style={{ marginTop: 0 }}>Next action</h2>
        <p style={{ margin: 0, color: "#4b5563" }}>{emptyLabel}</p>
      </article>
    );
  }

  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#ffffff", display: "grid", gap: 10 }}>
      <h2 style={{ margin: 0 }}>Next action</h2>
      <div style={{ border: `1px solid ${primary.blocked ? "#fecaca" : "#d1fae5"}`, background: primary.blocked ? "#fef2f2" : "#f0fdf4", borderRadius: 8, padding: 10, display: "grid", gap: 6 }}>
        <strong>{primary.label}</strong>
        {primary.reason ? <small>{primary.reason}</small> : null}
        {primary.blockers?.length ? (
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {primary.blockers.map((blocker, index) => (
              <li key={`${blocker}-${index}`}>
                <small>{blocker}</small>
              </li>
            ))}
          </ul>
        ) : null}
        {primary.href ? <Link href={primary.href}>{primary.blocked ? "Resolve blocker" : "Open action"}</Link> : null}
      </div>

      {secondary?.length ? (
        <div style={{ display: "grid", gap: 6 }}>
          <strong style={{ fontSize: 14 }}>Follow-up actions</strong>
          {secondary.map((item, index) => (
            <div key={`${item.label}-${index}`} style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 8, display: "grid", gap: 4 }}>
              <small>{item.label}</small>
              {item.href ? <Link href={item.href}>Open</Link> : null}
            </div>
          ))}
        </div>
      ) : null}
    </article>
  );
}

