"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SurfaceGuard } from "@/components/auth/surface-guard";
import { BlockerSummaryPanel } from "@/components/dashboard/BlockerSummaryPanel";
import { DashboardMetricStrip } from "@/components/dashboard/DashboardMetricStrip";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { DashboardWorkList } from "@/components/dashboard/DashboardWorkList";
import { HealthSummaryPanel } from "@/components/dashboard/HealthSummaryPanel";
import { QuickActionBar } from "@/components/dashboard/QuickActionBar";
import { RecentChangesPanel } from "@/components/dashboard/RecentChangesPanel";
import { loadAdminDashboard, type AdminDashboardData } from "@/features/admin/admin-dashboard-api";
import { useApi } from "@/providers/api-provider";

export default function AdminSurfacePage() {
  const request = useApi();
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await loadAdminDashboard(request);
      setDashboard(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin dashboard");
      setDashboard(null);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    void load();
  }, [load]);

  const healthMetrics = useMemo(
    () => (dashboard?.metrics ?? []).filter((item) => item.key === "runtime-status" || item.key === "latest-preflight"),
    [dashboard?.metrics]
  );

  return (
    <SurfaceGuard surface="admin">
      <section style={{ display: "grid", gap: 12 }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Admin Control Center</h1>
            <p style={{ marginTop: 6, marginBottom: 0 }}>Prioritized blockers, readiness state, runtime health, and immediate actions.</p>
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

        {loading && !dashboard ? <p>Loading admin dashboard…</p> : null}

        {dashboard ? (
          <>
            <DashboardMetricStrip metrics={dashboard.metrics} />

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(280px,1fr))", gap: 12 }}>
              <DashboardSection title="Launch blockers" description="Campaigns and readiness issues blocking progress">
                <BlockerSummaryPanel items={dashboard.blockers} emptyLabel="No launch blockers are currently visible." />
              </DashboardSection>

              <DashboardSection title="Runtime health" description="Current runtime and preflight posture">
                <HealthSummaryPanel metrics={healthMetrics} />
              </DashboardSection>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(280px,1fr))", gap: 12 }}>
              <DashboardSection title="Operational attention" description="Queues and anomalies needing review">
                <DashboardWorkList items={dashboard.attentionItems} emptyLabel="No operational attention items." />
              </DashboardSection>

              <DashboardSection title="Recent changes" description="Most recent timeline events and updates">
                <RecentChangesPanel items={dashboard.recentChanges} emptyLabel="No recent changes available." />
              </DashboardSection>
            </div>

            <DashboardSection title="Quick actions" description="Jump directly into high-value workflows">
              <QuickActionBar actions={dashboard.quickActions} />
            </DashboardSection>
          </>
        ) : null}

        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#ffffff", display: "grid", gap: 6 }}>
          <strong>Supporting navigation</strong>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <Link href="/admin/clients">Clients</Link>
            <Link href="/admin/campaigns">Campaigns</Link>
            <Link href="/admin/ingestion/account-runs">Ingestion account runs</Link>
            <Link href="/admin/ingestion/contact-runs">Contact discovery runs</Link>
            <Link href="/admin/templates">Templates</Link>
            <Link href="/admin/sequence-presets">Sequence presets</Link>
            <Link href="/admin/system">System operations</Link>
            <Link href="/admin/llm">LLM control plane</Link>
          </div>
        </article>
      </section>
    </SurfaceGuard>
  );
}
