"use client";

import type { RouteSurface } from "@/lib/auth/types";
import { canAccessSurface, getDeniedReason, getDefaultRoute } from "@/lib/auth/route-access";
import { useSession } from "@/providers/session-provider";
import Link from "next/link";

export function SurfaceGuard({ surface, children }: { surface: RouteSurface; children: React.ReactNode }) {
  const { status, session } = useSession();

  if (status === "loading") {
    return <section>Loading session…</section>;
  }

  if (status === "unauthenticated") {
    return (
      <section style={{ border: "1px solid #fde68a", background: "#fffbeb", color: "#92400e", borderRadius: 10, padding: 16 }}>
        <h2 style={{ marginTop: 0 }}>Authentication required</h2>
        <p style={{ marginBottom: 8 }}>You must sign in to access this route.</p>
        <Link href="/login">Go to login</Link>
      </section>
    );
  }

  if (!canAccessSurface(session, surface)) {
    const fallback = getDefaultRoute(session);
    return (
      <section style={{ border: "1px solid #fecaca", background: "#fef2f2", color: "#991b1b", borderRadius: 10, padding: 16 }}>
        <h2 style={{ marginTop: 0 }}>Access denied</h2>
        <p style={{ marginBottom: 8 }}>{getDeniedReason(surface)}</p>
        <Link href={fallback}>Go to your allowed surface</Link>
      </section>
    );
  }

  return <>{children}</>;
}
