import { SurfaceGuard } from "@/components/auth/surface-guard";
import Link from "next/link";

export default function ClientSurfacePage() {
  return (
    <SurfaceGuard surface="client">
      <section style={{ display: "grid", gap: 12 }}>
        <h1 style={{ margin: 0 }}>Client Control Panel</h1>
        <p style={{ margin: 0 }}>Read-only visibility into campaigns, weekly reports, and handoff timeline evidence.</p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(220px,1fr))", gap: 12 }}>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Campaign overview</h2>
            <p style={{ marginTop: 0 }}>Status, ICP summary, and recent updates for your campaigns.</p>
            <Link href="/client/campaigns">Open campaigns</Link>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Weekly reports</h2>
            <p style={{ marginTop: 0 }}>Period summaries with CSV export retrieval when available.</p>
            <Link href="/client/reports">Open reports</Link>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Handoff log</h2>
            <p style={{ marginTop: 0 }}>Timeline visibility for campaign handoffs and outcomes.</p>
            <Link href="/client/handoffs">Open handoffs</Link>
          </article>
        </div>
      </section>
    </SurfaceGuard>
  );
}
