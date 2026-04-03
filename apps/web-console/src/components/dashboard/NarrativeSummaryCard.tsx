"use client";

import Link from "next/link";

export function NarrativeSummaryCard({
  title,
  summary,
  href,
  actionLabel
}: {
  title: string;
  summary: string;
  href?: string;
  actionLabel?: string;
}) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#ffffff", display: "grid", gap: 8 }}>
      <strong>{title}</strong>
      <p style={{ margin: 0, color: "#374151" }}>{summary}</p>
      {href ? <Link href={href}>{actionLabel ?? "Open"}</Link> : null}
    </article>
  );
}

