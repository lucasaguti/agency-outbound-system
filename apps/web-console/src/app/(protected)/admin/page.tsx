import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SurfaceHealthBanner } from "@/components/observability/surface-health-banner";
import Link from "next/link";

export default function AdminSurfacePage() {
  return (
    <SurfaceGuard surface="admin">
      <section style={{ display: "grid", gap: 12 }}>
        <h1 style={{ margin: 0 }}>Admin Control Panel</h1>
        <p style={{ margin: 0 }}>
          Configuration and lifecycle workflows for playbooks, offers, campaigns, and sending identities.
        </p>
        <SurfaceHealthBanner compact />

        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(260px,1fr))", gap: 12 }}>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Playbooks / Templates / Presets</h2>
            <p style={{ marginTop: 0 }}>Read-focused visibility for approved configuration artifacts.</p>
            <Link href="/admin/playbooks">Open catalog</Link>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Offers</h2>
            <p style={{ marginTop: 0 }}>Create, edit, and review readiness with auditable outcomes.</p>
            <Link href="/admin/offers">Open offers</Link>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Campaigns</h2>
            <p style={{ marginTop: 0 }}>Launch checks, approvals, activation, pause, and override controls.</p>
            <Link href="/admin/campaigns">Open campaigns</Link>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Sending identities</h2>
            <p style={{ marginTop: 0 }}>Status evidence and lifecycle actions (activate, pause, fail).</p>
            <Link href="/admin/sending-identities">Open sending identities</Link>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>System operations</h2>
            <p style={{ marginTop: 0 }}>Runtime health, preflight execution, recent history, and evidence.</p>
            <Link href="/admin/system">Open system operations</Link>
          </article>
        </div>
      </section>
    </SurfaceGuard>
  );
}
