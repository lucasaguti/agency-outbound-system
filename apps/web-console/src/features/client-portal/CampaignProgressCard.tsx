"use client";

import Link from "next/link";

export function CampaignProgressCard({
  campaignName,
  status,
  recentActivity,
  href
}: {
  campaignName: string;
  status: string;
  recentActivity: string;
  href: string;
}) {
  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 12, background: "#ffffff", display: "grid", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <strong>{campaignName}</strong>
        <small style={{ color: "#374151" }}>{status}</small>
      </div>
      <p style={{ margin: 0, color: "#4b5563" }}>{recentActivity}</p>
      <div>
        <Link href={href}>Open campaign view</Link>
      </div>
    </article>
  );
}

