"use client";

import type { RouteSurface } from "@/lib/auth/types";
import { canAccessSurface, getDeniedReason } from "@/lib/auth/guards";
import { useSession } from "@/components/providers/session-provider";

export function SurfaceGuard({ surface, children }: { surface: RouteSurface; children: React.ReactNode }) {
  const { session } = useSession();

  if (!canAccessSurface(session, surface)) {
    return (
      <section style={{ border: "1px solid #fecaca", background: "#fef2f2", color: "#991b1b", borderRadius: 10, padding: 16 }}>
        <h2 style={{ marginTop: 0 }}>Access denied</h2>
        <p style={{ marginBottom: 8 }}>{getDeniedReason(surface)}</p>
        <p style={{ marginBottom: 0 }}>Provide the correct token in the shared header session bootstrap.</p>
      </section>
    );
  }

  return <>{children}</>;
}
