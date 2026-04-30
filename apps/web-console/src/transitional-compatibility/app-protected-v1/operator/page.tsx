"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { SurfaceGuard } from "@/components/auth/surface-guard";
import { DashboardMetricStrip } from "@/components/dashboard/DashboardMetricStrip";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { DashboardWorkList } from "@/components/dashboard/DashboardWorkList";
import { HealthSummaryPanel } from "@/components/dashboard/HealthSummaryPanel";
import { QuickActionBar } from "@/components/dashboard/QuickActionBar";
import { loadOperatorDashboard, type OperatorDashboardData } from "@/features/operator/operator-dashboard-api";
import { useApi } from "@/providers/api-provider";

export default function OperatorSurfacePage() {
  const request = useApi();
  const [dashboard, setDashboard] = useState<OperatorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await loadOperatorDashboard(request);
      setDashboard(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load operator dashboard");
      setDashboard(null);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <SurfaceGuard surface="operator">
      <section style={{ display: "grid", gap: 12 }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div>
            <h1 style={{ marginBottom: 0 }}>Operator Work Queue</h1>
            <p style={{ marginTop: 6, marginBottom: 0 }}>Immediate queue action, SLA risk, manual review, and runtime context.</p>
          </div>
          <button type="button" onClick={() => void load()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </header>

        {error ? (
          <article style={{ border: "1px solid #fecaca", background: "#fef2f2", color: "#991b1b", borderRadius: 10, padding: 12 }}>
            {error}
          </article>
        ) : null}

        {dashboard?.degraded.length ? (
          <article style={{ border: "1px solid #fde68a", background: "#fffbeb", color: "#92400e", borderRadius: 10, padding: 12, display: "grid", gap: 4 }}>
            <strong>Partial data loaded</strong>
            {dashboard.degraded.map((item, index) => (
              <small key={`degraded-${index}`}>{item}</small>
            ))}
          </article>
        ) : null}

        {loading && !dashboard ? <p>Loading operator dashboard…</p> : null}

        {dashboard ? (
          <>
            <DashboardMetricStrip metrics={dashboard.metrics} />

            <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 12 }}>
              <DashboardSection title="My work now" description="Prioritized queue preview with next-best actions">
                <DashboardWorkList items={dashboard.workNow} emptyLabel="No active reply queue items right now." />
              </DashboardSection>

              <DashboardSection title="Manual review / handoffs" description="Queues requiring operator decisions">
                <DashboardWorkList items={dashboard.manualReview} emptyLabel="No manual review items waiting." />
              </DashboardSection>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <DashboardSection title="Runtime visibility" description="Operational health context for today">
                <HealthSummaryPanel metrics={dashboard.metrics.filter((item) => item.key === "runtime")} />
              </DashboardSection>

              <DashboardSection title="Quick actions" description="Jump into highest-priority queues">
                <QuickActionBar actions={dashboard.quickActions} />
              </DashboardSection>
            </div>
          </>
        ) : null}

        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#ffffff", display: "grid", gap: 6 }}>
          <strong>Supporting navigation</strong>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <Link href="/operator/reply-sla/queue">Reply SLA queue</Link>
            <Link href="/operator/qualification">Qualification</Link>
            <Link href="/operator/ingestion-exceptions">LLM exceptions</Link>
            <Link href="/operator/system">System operations</Link>
            <Link href="/operator/contacts">Contacts</Link>
            <Link href="/operator/accounts">Accounts</Link>
          </div>
        </article>
      </section>
    </SurfaceGuard>
  );
}
