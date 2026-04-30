export default function LoginPage() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <section style={{ maxWidth: 760, width: "100%", border: "1px solid #e5e7eb", borderRadius: 12, padding: 20 }}>
        <h1 style={{ marginTop: 0 }}>Login retired during v2 thin-shell reset</h1>
        <p>
          Authentication UI is temporarily disabled in the active shell. Use the stability probe at <code>/api/health</code>
          while v2 auth and role surfaces are rebuilt.
        </p>
      </section>
    </main>
  );
}

