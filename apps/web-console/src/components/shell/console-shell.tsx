"use client";

import Link from "next/link";
import { API_BASE_URL } from "@/lib/config/env";
import { useSession } from "@/components/providers/session-provider";

export function ConsoleShell({ children }: { children: React.ReactNode }) {
  const { tokenInput, setTokenInput, session } = useSession();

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
            <strong>Agency Outbound Web Console (Step 17)</strong>
            <code>API: {API_BASE_URL}</code>
          </div>

          <nav style={{ display: "flex", gap: 12 }}>
            <Link href="/admin">/admin</Link>
            <Link href="/operator">/operator</Link>
            <Link href="/client">/client</Link>
          </nav>

          <label style={{ display: "grid", gap: 6 }}>
            Shared JWT bootstrap token
            <input
              value={tokenInput}
              onChange={(event) => setTokenInput(event.target.value)}
              placeholder="Paste API JWT (operator or client)"
              style={{ width: "100%", padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8 }}
            />
          </label>

          <small>
            Session: {session ? `${session.principalType} / ${session.role}${session.email ? ` / ${session.email}` : ""}` : "none"}
          </small>
        </div>
      </header>

      <main style={{ maxWidth: 1100, margin: "0 auto", width: "100%", padding: 16 }}>{children}</main>
    </div>
  );
}
