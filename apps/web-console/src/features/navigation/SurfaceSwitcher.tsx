"use client";

import { useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getSurfaceFromPathname, getVisibleSurfaces } from "@/lib/auth/route-access";
import type { RouteSurface } from "@/lib/auth/types";
import { useSession } from "@/providers/session-provider";

const LAST_SURFACE_KEY = "web-console.last-surface.v1";

function readLastSurface(): RouteSurface | null {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem(LAST_SURFACE_KEY);
  if (value === "admin" || value === "operator" || value === "client") {
    return value;
  }
  return null;
}

function persistLastSurface(surface: RouteSurface): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LAST_SURFACE_KEY, surface);
}

export function SurfaceSwitcher() {
  const { session } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const visible = getVisibleSurfaces(session);
  const current = getSurfaceFromPathname(pathname) ?? visible[0] ?? "operator";

  const options = useMemo(() => {
    const preferred = readLastSurface();
    if (!preferred || !visible.includes(preferred)) {
      return visible;
    }
    return [preferred, ...visible.filter((surface) => surface !== preferred)];
  }, [visible]);

  if (visible.length <= 1) {
    return null;
  }

  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <small>Surface</small>
      <select
        value={current}
        onChange={(event) => {
          const next = event.target.value as RouteSurface;
          persistLastSurface(next);
          router.push(`/${next}`);
        }}
      >
        {options.map((surface) => (
          <option key={surface} value={surface}>
            {surface}
          </option>
        ))}
      </select>
    </label>
  );
}

