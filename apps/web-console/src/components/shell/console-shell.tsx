"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { API_BASE_URL } from "@/lib/config/env";
import { getVisibleSurfaces } from "@/lib/auth/route-access";
import type { RouteSurface } from "@/lib/auth/types";
import { useSession } from "@/providers/session-provider";

const SURFACE_LABEL: Record<RouteSurface, string> = {
  admin: "/admin",
  operator: "/operator",
  client: "/client"
};

export function ConsoleShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { session, logout } = useSession();
  const visibleSurfaces = getVisibleSurfaces(session);

  return (
    <div style={{ minHeight: "100vh", display: "grid", gridTemplateRows: "auto 1fr" }}>
      <header
        style={{
          borderBottom: "1px solid #e5e7eb",
          background: "#ffffff",
          position: "sticky",
          top: 0,
          zIndex: 10
        }}
      >
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: 16, display: "grid", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
            <strong>Agency Outbound Web Console</strong>
            <code>API: {API_BASE_URL}</code>
          </div>

          <nav style={{ display: "flex", gap: 12 }}>
            {visibleSurfaces.map((surface) => {
              const href = `/${surface}`;
              const active = pathname.startsWith(href);
              return (
                <Link
                  key={surface}
                  href={href}
                  style={{
                    fontWeight: active ? 700 : 500,
                    textDecoration: active ? "underline" : "none"
                  }}
                >
                  {SURFACE_LABEL[surface]}
                </Link>
              );
            })}
          </nav>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <small>
              Session: {session ? `${session.principalType} / ${session.role} / ${session.email}` : "none"}
              {session?.clientId ? ` / client:${session.clientId}` : ""}
            </small>
            <button
              type="button"
              onClick={() => logout("logout")}
              style={{ border: "1px solid #d1d5db", borderRadius: 8, padding: "6px 10px", background: "white" }}
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1100, margin: "0 auto", width: "100%", padding: 16 }}>{children}</main>
    </div>
  );
}
