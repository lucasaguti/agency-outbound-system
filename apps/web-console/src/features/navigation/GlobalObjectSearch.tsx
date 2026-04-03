"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getVisibleSurfaces } from "@/lib/auth/route-access";
import { useSession } from "@/providers/session-provider";
import { searchObjects } from "@/features/navigation/search-api";

export function GlobalObjectSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const { session } = useSession();
  const visibleSurfaces = getVisibleSurfaces(session);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const isCmdK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      const isSlash = event.key === "/" && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLTextAreaElement);
      if (!isCmdK && !isSlash) {
        return;
      }
      event.preventDefault();
      setOpen(true);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const results = useMemo(() => searchObjects(query, visibleSurfaces), [query, visibleSurfaces]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{ border: "1px solid #d1d5db", borderRadius: 8, padding: "6px 10px", background: "#fff" }}
      >
        Search (Ctrl/Cmd+K)
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(17,24,39,0.45)",
            display: "grid",
            placeItems: "start center",
            paddingTop: 90,
            zIndex: 40
          }}
          onClick={() => setOpen(false)}
        >
          <section
            onClick={(event) => event.stopPropagation()}
            style={{ width: "min(760px,92vw)", background: "#fff", borderRadius: 12, border: "1px solid #e5e7eb", padding: 12, display: "grid", gap: 10 }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <strong>Global object jump</strong>
              <button type="button" onClick={() => setOpen(false)} style={{ border: "1px solid #d1d5db", borderRadius: 8, padding: "4px 8px", background: "#fff" }}>
                Close
              </button>
            </div>
            <input
              autoFocus
              placeholder="Search client, campaign, contact, account, thread, enrollment, suppression, template..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              style={{ border: "1px solid #d1d5db", borderRadius: 8, padding: "10px 12px" }}
            />
            <div style={{ display: "grid", gap: 8, maxHeight: 360, overflow: "auto" }}>
              {results.length === 0 ? <small style={{ color: "#6b7280" }}>No results for current query.</small> : null}
              {results.map((result) => (
                <Link
                  key={result.id}
                  href={result.href}
                  onClick={(event) => {
                    event.preventDefault();
                    setOpen(false);
                    router.push(result.href);
                  }}
                  style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 10, textDecoration: "none", color: "inherit", display: "grid", gap: 3 }}
                >
                  <strong>{result.name}</strong>
                  <small>
                    {result.type} · status:{result.status} · parent:{result.parentReference} · surface:{result.surface}
                  </small>
                </Link>
              ))}
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}

