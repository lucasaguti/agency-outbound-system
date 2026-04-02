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
            <h2 style={{ marginTop: 0 }}>Clients</h2>
            <p style={{ marginTop: 0 }}>First-class onboarding and dependency-readiness workspace for catalog/config operations.</p>
            <div style={{ display: "grid", gap: 6 }}>
              <Link href="/admin/clients">Open clients</Link>
              <Link href="/admin/client-profiles">Open client profiles</Link>
              <small>Step 43 adds list/detail/create/edit and onboarding workspace routing with readiness summary.</small>
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Playbooks / Templates / Presets</h2>
            <p style={{ marginTop: 0 }}>Catalog and lifecycle management for reusable campaign configuration artifacts.</p>
            <div style={{ display: "grid", gap: 6 }}>
              <Link href="/admin/playbooks">Open catalog</Link>
              <Link href="/admin/templates">Manage templates</Link>
              <Link href="/admin/sequence-presets">Manage sequence presets</Link>
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Offers</h2>
            <p style={{ marginTop: 0 }}>Create, edit, and review readiness with auditable outcomes.</p>
            <Link href="/admin/offers">Open offers</Link>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Campaigns</h2>
            <p style={{ marginTop: 0 }}>Launch checks, approvals, activation, pause, and override controls.</p>
            <div style={{ display: "grid", gap: 6 }}>
              <Link href="/admin/campaigns">Open campaigns</Link>
              <Link href="/admin/sequence-enrollments">Open sequence enrollments</Link>
              <small>
                Campaign economics is linked from campaign detail and onboarding runtime context.
              </small>
            </div>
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
            <div style={{ marginTop: 6 }}>
              <Link href="/admin/llm">Open LLM control plane</Link>
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Contacts / Accounts</h2>
            <p style={{ marginTop: 0 }}>Direct read surfaces for sendability, fit, provenance, and linked activity.</p>
            <div style={{ display: "grid", gap: 6 }}>
              <Link href="/admin/contacts">Open contacts</Link>
              <Link href="/admin/accounts">Open accounts</Link>
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Qualification / Lead-pool</h2>
            <p style={{ marginTop: 0 }}>Review queue controls and exhaustion monitoring for in-flight operations.</p>
            <div style={{ display: "grid", gap: 6 }}>
              <Link href="/admin/qualification">Open qualification queue</Link>
              <Link href="/admin/lead-pool">Open lead-pool snapshots</Link>
              <Link href="/admin/suppressions">Open suppressions</Link>
              <Link href="/admin/ingestion-exceptions">Open LLM exception queue</Link>
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Operator-led ingestion</h2>
            <p style={{ marginTop: 0 }}>Start and review account/contact ingestion, then inspect final sendable summary.</p>
            <div style={{ display: "grid", gap: 6 }}>
              <Link href="/admin/ingestion/account-runs">Open account ingestion runs</Link>
              <Link href="/admin/ingestion/contact-runs">Open contact discovery runs</Link>
              <Link href="/admin/ingestion/research/seed-profiles">Open research seed profiles</Link>
              <small>Step 40 duplicate/merge/provenance hooks are available through research run detail and API client actions.</small>
              <small>Step 41 adds geography verification and sendability blocker visibility for outbound handoff readiness.</small>
              <Link href="/admin/ingestion/sendable-summary">Open sendable summary</Link>
            </div>
          </article>
        </div>
      </section>
    </SurfaceGuard>
  );
}
