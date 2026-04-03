"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { API_BASE_URL } from "@/lib/config/env";
import { getSurfaceFromPathname, getVisibleSurfaces } from "@/lib/auth/route-access";
import type { RouteSurface } from "@/lib/auth/types";
import { PageBreadcrumbs } from "@/components/layout/PageBreadcrumbs";
import { PageHeader } from "@/components/layout/PageHeader";
import { SurfaceHealthBanner } from "@/components/observability/surface-health-banner";
import { GlobalObjectSearch } from "@/features/navigation/GlobalObjectSearch";
import { PinnedItemsMenu } from "@/features/navigation/PinnedItemsMenu";
import { RecentItemsMenu } from "@/features/navigation/RecentItemsMenu";
import { SurfaceSwitcher } from "@/features/navigation/SurfaceSwitcher";
import {
  getBreadcrumbs,
  getNavItemsForSurface,
  getRouteMeta,
  isNavItemActive
} from "@/features/navigation/navigation-schema";
import { listPinnedItems, togglePinnedItem, trackRecentItem } from "@/features/navigation/recent-items-store";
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
  const currentSurface = getSurfaceFromPathname(pathname) ?? visibleSurfaces[0] ?? "operator";
  const routeMeta = getRouteMeta(pathname);
  const navItems = getNavItemsForSurface(currentSurface);
  const breadcrumbs = useMemo(() => getBreadcrumbs(pathname), [pathname]);
  const [isPinned, setPinned] = useState(false);

  useEffect(() => {
    if (!routeMeta?.supportsRecent) {
      return;
    }

    trackRecentItem({
      key: pathname,
      href: pathname,
      label: routeMeta.title,
      surface: routeMeta.surface
    });
  }, [pathname, routeMeta]);

  useEffect(() => {
    const pinned = listPinnedItems();
    setPinned(Boolean(pinned.find((entry) => entry.href === pathname)));
  }, [pathname]);

  return (
    <div style={{ minHeight: "100vh", display: "grid", gridTemplateRows: "auto 1fr", background: "#f9fafb" }}>
      <header
        style={{
          borderBottom: "1px solid #e5e7eb",
          background: "#ffffff",
          position: "sticky",
          top: 0,
          zIndex: 10
        }}
      >
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: 16, display: "grid", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
            <strong>Agency Outbound Web Console</strong>
            <code>API: {API_BASE_URL}</code>
          </div>

          <nav style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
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
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <GlobalObjectSearch />
              <RecentItemsMenu />
              <PinnedItemsMenu />
              <SurfaceSwitcher />
            </div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "end" }}>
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
        </div>
      </header>

      <main style={{ maxWidth: 1280, margin: "0 auto", width: "100%", padding: 16 }}>
        <div style={{ display: "grid", gridTemplateColumns: "260px 1fr", gap: 12, alignItems: "start" }}>
          <aside style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 10, background: "#ffffff", position: "sticky", top: 96 }}>
            <strong style={{ display: "block", marginBottom: 8 }}>Navigation</strong>
            {Array.from(new Set(navItems.map((item) => item.group))).map((group) => (
              <section key={group} style={{ display: "grid", gap: 4, marginBottom: 10 }}>
                <small style={{ color: "#6b7280", fontWeight: 700 }}>{group}</small>
                {navItems
                  .filter((item) => item.group === group)
                  .map((item) => {
                    const active = isNavItemActive(item, pathname);
                    return (
                      <Link
                        key={item.key}
                        href={item.href}
                        style={{
                          padding: "6px 8px",
                          borderRadius: 8,
                          textDecoration: "none",
                          color: active ? "#111827" : "#374151",
                          background: active ? "#eef2ff" : "transparent",
                          fontWeight: active ? 700 : 500
                        }}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
              </section>
            ))}
          </aside>

          <section style={{ display: "grid", gap: 10 }}>
            <PageBreadcrumbs items={breadcrumbs} />
            <PageHeader
              title={routeMeta?.title ?? "Workspace"}
              subtitle={`${currentSurface.toUpperCase()} · ${routeMeta?.group ?? "Overview"}`}
              metadataChips={<small style={{ border: "1px solid #e5e7eb", borderRadius: 999, padding: "2px 8px" }}>{pathname}</small>}
              secondaryActions={
                <button
                  type="button"
                  onClick={() => {
                    const next = togglePinnedItem({
                      key: pathname,
                      href: pathname,
                      label: routeMeta?.title ?? pathname,
                      surface: currentSurface
                    });
                    setPinned(Boolean(next.find((entry) => entry.href === pathname)));
                  }}
                  style={{ border: "1px solid #d1d5db", borderRadius: 8, padding: "6px 10px", background: "#fff" }}
                >
                  {isPinned ? "Unpin page" : "Pin page"}
                </button>
              }
            />
            {currentSurface === "admin" || currentSurface === "operator" ? <SurfaceHealthBanner compact /> : null}
            <div>{children}</div>
          </section>
        </div>
      </main>
    </div>
  );
}
