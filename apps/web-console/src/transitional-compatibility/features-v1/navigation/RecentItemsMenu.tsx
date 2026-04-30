"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { canAccessPathname } from "@/lib/auth/route-access";
import { useSession } from "@/providers/session-provider";
import { listRecentItems, type RecentItem } from "@/features/navigation/recent-items-store";

export function RecentItemsMenu() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<RecentItem[]>([]);
  const { session } = useSession();

  useEffect(() => {
    if (!open) return;
    setItems(listRecentItems().filter((item) => canAccessPathname(session, item.href)));
  }, [open, session]);

  return (
    <div style={{ position: "relative" }}>
      <button type="button" onClick={() => setOpen((value) => !value)} style={{ border: "1px solid #d1d5db", borderRadius: 8, padding: "6px 10px", background: "#fff" }}>
        Recent
      </button>
      {open ? (
        <div
          style={{
            position: "absolute",
            right: 0,
            marginTop: 8,
            width: 320,
            maxHeight: 360,
            overflow: "auto",
            border: "1px solid #e5e7eb",
            borderRadius: 10,
            background: "#ffffff",
            boxShadow: "0 10px 25px rgba(0,0,0,0.08)",
            padding: 10,
            display: "grid",
            gap: 8,
            zIndex: 20
          }}
        >
          <strong>Recent items</strong>
          {items.length === 0 ? <small style={{ color: "#6b7280" }}>No recent items yet.</small> : null}
          {items.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              onClick={() => setOpen(false)}
              style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 8, textDecoration: "none", color: "inherit" }}
            >
              <div style={{ fontWeight: 600 }}>{item.label}</div>
              <small style={{ color: "#6b7280" }}>
                {item.surface} · {item.href}
              </small>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

