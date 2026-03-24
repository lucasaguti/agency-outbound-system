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
      </section>
    </SurfaceGuard>
  );
}
