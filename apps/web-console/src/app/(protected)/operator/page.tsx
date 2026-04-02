import { SurfaceGuard } from "@/components/auth/surface-guard";
import { SurfaceHealthBanner } from "@/components/observability/surface-health-banner";
import Link from "next/link";

export default function OperatorSurfacePage() {
  return (
    <SurfaceGuard surface="operator">
      <section style={{ display: "grid", gap: 12 }}>
        <h1 style={{ marginBottom: 0 }}>Operator Control Panel</h1>
        <p style={{ marginTop: 0 }}>
          Workflow loop: reply queue → thread detail → takeover/manual reply/handoff/suppression.
        </p>
        <SurfaceHealthBanner compact />
        <div style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 14, background: "#ffffff", display: "grid", gap: 8 }}>
          <Link href="/operator/reply-sla/queue">Open reply SLA queue</Link>
          <small>Start with active SLA items prioritized by urgency and due time.</small>
        </div>

        <div style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 14, background: "#ffffff", display: "grid", gap: 8 }}>
          <Link href="/operator/system">Open system operations</Link>
          <small>Review runtime health, execute preflight, and inspect evidence history.</small>
        </div>

        <div style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 14, background: "#ffffff", display: "grid", gap: 8 }}>
          <Link href="/operator/contacts">Open contacts</Link>
          <small>Inspect sendability, suppression, and qualification context directly.</small>
          <Link href="/operator/suppressions">Open suppressions (read-only)</Link>
        </div>

        <div style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 14, background: "#ffffff", display: "grid", gap: 8 }}>
          <Link href="/operator/accounts">Open accounts</Link>
          <small>Review fit status, linked contacts, and thread saturation signals.</small>
        </div>

        <div style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 14, background: "#ffffff", display: "grid", gap: 8 }}>
          <Link href="/operator/qualification">Open qualification queue</Link>
          <small>Prioritize review-required records and apply deterministic review actions.</small>
        </div>

        <div style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 14, background: "#ffffff", display: "grid", gap: 8 }}>
          <Link href="/operator/lead-pool">Open lead-pool snapshots</Link>
          <small>Track exhaustion warning states and remaining reachable population.</small>
        </div>

        <div style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 14, background: "#ffffff", display: "grid", gap: 8 }}>
          <strong>Ingestion control plane</strong>
          <Link href="/operator/ingestion/account-runs">Account ingestion runs</Link>
          <Link href="/operator/ingestion/contact-runs">Contact discovery runs</Link>
          <Link href="/operator/ingestion/research/seed-profiles">Research seed profiles</Link>
          <small>Step 40 hooks live in research run detail via duplicate/provenance/review API calls.</small>
          <small>Step 41 hooks add geography verification mode and sendability blocker visibility plus handoff eligibility checks.</small>
          <Link href="/operator/ingestion/sendable-summary">Sendable summary</Link>
          <small>Run account/contact ingestion flow and inspect final sendable candidates.</small>
        </div>

        <div style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 14, background: "#ffffff", display: "grid", gap: 8 }}>
          <Link href="/operator/ingestion-exceptions">Open LLM exception queue</Link>
          <small>Review LLM-assist review-required candidates with evidence-backed allow/deny controls.</small>
        </div>
      </section>
    </SurfaceGuard>
  );
}
