const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api";

async function readJson(path: string) {
  try {
    const response = await fetch(`${API_BASE}${path}`, { cache: "no-store" });
    const body = await response.json();
    return { ok: response.ok, body };
  } catch (error) {
    return {
      ok: false,
      body: {
        status: "DEGRADED",
        error: error instanceof Error ? error.message : String(error)
      }
    };
  }
}

export default async function SystemStatusPage() {
  const [health, preflight] = await Promise.all([readJson("/health"), readJson("/preflight")]);

  return (
    <main style={{ minHeight: "100vh", padding: 24 }}>
      <section style={{ maxWidth: 960, margin: "0 auto", border: "1px solid #e5e7eb", borderRadius: 12, padding: 20 }}>
        <h1 style={{ marginTop: 0 }}>System Status</h1>
        <p>Operational readiness for Phase 1 auth shell.</p>

        <h2>Health</h2>
        <pre style={{ background: "#f8fafc", padding: 12, borderRadius: 8, overflow: "auto" }}>
          {JSON.stringify(health.body, null, 2)}
        </pre>

        <h2>Preflight</h2>
        <pre style={{ background: "#f8fafc", padding: 12, borderRadius: 8, overflow: "auto" }}>
          {JSON.stringify(preflight.body, null, 2)}
        </pre>
      </section>
    </main>
  );
}
