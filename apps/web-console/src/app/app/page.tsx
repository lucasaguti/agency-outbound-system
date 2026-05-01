"use client";

import Link from "next/link";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api";

async function logout(): Promise<void> {
  await fetch(`${API_BASE}/auth/logout`, {
    method: "POST",
    credentials: "include"
  });
}

export default function AdminAppPage() {
  return (
    <main style={{ minHeight: "100vh", padding: 24 }}>
      <section style={{ maxWidth: 960, margin: "0 auto", border: "1px solid #e5e7eb", borderRadius: 12, padding: 20 }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <h1 style={{ margin: 0 }}>AgencyOS Admin Shell</h1>
          <button
            onClick={async () => {
              try {
                await logout();
              } finally {
                window.location.href = "/login";
              }
            }}
          >
            Logout
          </button>
        </header>

        <p style={{ marginTop: 12 }}>Auth/session confirmed. Future modules remain disabled in Phase 1.</p>

        <nav style={{ display: "flex", gap: 16, marginBottom: 16 }}>
          <Link href="/app">Home</Link>
          <Link href="/app/system-status">System Status</Link>
        </nav>

        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: 12 }}>
          {[
            "Campaigns",
            "Sending Identities",
            "Playbooks",
            "Offers",
            "Templates",
            "Replies"
          ].map((name) => (
            <article key={name} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, opacity: 0.7 }}>
              <h3 style={{ margin: 0 }}>{name}</h3>
              <p style={{ marginBottom: 8 }}>Coming next</p>
              <button disabled>Disabled</button>
            </article>
          ))}
        </section>
      </section>
    </main>
  );
}
