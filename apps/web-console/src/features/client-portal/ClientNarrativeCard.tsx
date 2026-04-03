"use client";

import Link from "next/link";

export function ClientNarrativeCard({
  title,
  summary,
  href,
  actionLabel
}: {
  title: string;
  summary: string;
  href: string;
  actionLabel: string;
}) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 12, background: "#ffffff", display: "grid", gap: 8 }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>{title}</h3>
      <p style={{ margin: 0, color: "#4b5563" }}>{summary}</p>
      <div>
        <Link href={href}>{actionLabel}</Link>
      </div>
    </article>
  );
}

