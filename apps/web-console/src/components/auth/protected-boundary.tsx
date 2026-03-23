"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getDefaultRoute, getSurfaceFromPathname, canAccessSurface } from "@/lib/auth/route-access";
import { useSession } from "@/providers/session-provider";

export function ProtectedBoundary({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status, session } = useSession();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    if (status === "authenticated" && session) {
      const surface = getSurfaceFromPathname(pathname);
      if (surface && !canAccessSurface(session, surface)) {
        router.replace(getDefaultRoute(session));
      }
    }
  }, [status, session, pathname, router]);

  if (status === "loading") {
    return <section>Loading session…</section>;
  }

  if (status === "unauthenticated") {
    return (
      <section style={{ border: "1px solid #fde68a", background: "#fffbeb", color: "#92400e", borderRadius: 10, padding: 16 }}>
        <h2 style={{ marginTop: 0 }}>Authentication required</h2>
        <p style={{ marginBottom: 8 }}>You must sign in to access this area.</p>
        <Link href="/login">Go to login</Link>
      </section>
    );
  }

  return <>{children}</>;
}

