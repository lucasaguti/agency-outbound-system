export default function HomePage() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <section style={{ maxWidth: 760, width: "100%", border: "1px solid #e5e7eb", borderRadius: 12, padding: 20 }}>
        <h1 style={{ marginTop: 0 }}>Agency Outbound System v2</h1>
        <p>Thin-shell reset is active.</p>
        <ul>
          <li>Active API contract: <code>/api/health</code></li>
          <li>Legacy feature endpoints are intentionally retired from active runtime.</li>
          <li>v2 domain/application/contracts seams are now the implementation path.</li>
        </ul>
      </section>
    </main>
  );
}
