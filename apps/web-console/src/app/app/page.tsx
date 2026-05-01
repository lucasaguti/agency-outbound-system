import Link from "next/link";

export default function AdminAppPage() {
  return (
    <main style={{ minHeight: "100vh", padding: 24 }}>
      <section style={{ maxWidth: 960, margin: "0 auto", border: "1px solid #e5e7eb", borderRadius: 12, padding: 20 }}>
        <h1 style={{ marginTop: 0 }}>Admin Shell</h1>
        <p>Phase 1 auth shell is active.</p>
        <ul>
          <li>
            <Link href="/app/system-status">System Status</Link>
          </li>
        </ul>
      </section>
    </main>
  );
}
