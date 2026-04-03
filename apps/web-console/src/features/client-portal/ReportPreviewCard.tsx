"use client";

import Link from "next/link";

export function ReportPreviewCard({
  title,
  summary,
  href,
  available
}: {
  title: string;
  summary: string;
  href: string;
  available: boolean;
}) {
  return (
    <article
      style={{
        border: `1px solid ${available ? "#bfdbfe" : "#e5e7eb"}`,
        borderRadius: 12,
        padding: 12,
        background: available ? "#eff6ff" : "#ffffff",
        display: "grid",
        gap: 8
      }}
    >
      <h3 style={{ margin: 0, fontSize: 16 }}>{title}</h3>
      <p style={{ margin: 0, color: "#4b5563" }}>{summary}</p>
      <div>
        <Link href={href}>{available ? "Open latest report" : "Open report history"}</Link>
      </div>
    </article>
  );
}

