"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { label: "Dashboard", href: "/app" },
  { label: "Campaigns", href: "/app/campaigns" },
  { label: "Playbooks", href: "/app/playbooks" },
  { label: "Offers", href: "/app/offers" },
  { label: "Sequence Presets", href: "/app/sequence-presets" },
  { label: "Templates", href: "/app/templates" },
  { label: "Geography", href: "/app/geography" },
  { label: "Sending Identities", href: "/app/sending-identities" },
  { label: "System Status", href: "/app/system-status" }
];

export function Phase2Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div style={{ minHeight: "100vh", display: "grid", gridTemplateColumns: "240px 1fr" }}>
      <aside style={{ borderRight: "1px solid #e5e7eb", padding: 16 }}>
        <h2 style={{ marginTop: 0 }}>AgencyOS</h2>
        <nav style={{ display: "grid", gap: 8 }}>
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  textDecoration: "none",
                  padding: "8px 10px",
                  borderRadius: 8,
                  background: active ? "#eef2ff" : "transparent",
                  color: "#111827"
                }}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <main style={{ padding: 24 }}>{children}</main>
    </div>
  );
}

