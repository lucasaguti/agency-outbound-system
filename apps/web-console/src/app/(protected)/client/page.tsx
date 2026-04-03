"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { SurfaceGuard } from "@/components/auth/surface-guard";
import { DashboardMetricStrip } from "@/components/dashboard/DashboardMetricStrip";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { DashboardWorkList } from "@/components/dashboard/DashboardWorkList";
import { NarrativeSummaryCard } from "@/components/dashboard/NarrativeSummaryCard";
import { RecentChangesPanel } from "@/components/dashboard/RecentChangesPanel";
import { loadClientDashboard, type ClientDashboardData } from "@/features/client/client-dashboard-api";
import { useApi } from "@/providers/api-provider";
import { useSession } from "@/providers/session-provider";

export default function ClientSurfacePage() {
  const request = useApi();
  const { session } = useSession();
  const [dashboard, setDashboard] = useState<ClientDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.clientId) {
      setError("Client context missing. Please sign in again.");
      setLoading(false);
      setDashboard(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const next = await loadClientDashboard(request, session.clientId);
      setDashboard(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load client dashboard");
      setDashboard(null);
    } finally {
      setLoading(false);
    }
  }, [request, session?.clientId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <SurfaceGuard surface="client">
      <section style={{ display: "grid", gap: 12 }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Client Performance Overview</h1>
            <p style={{ marginTop: 6, marginBottom: 0 }}>Progress, outcomes, reports, and handoff visibility in a read-only summary.</p>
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

        {loading && !dashboard ? <p>Loading client overview…</p> : null}

        {dashboard ? (
          <>
            <DashboardMetricStrip metrics={dashboard.metrics} />

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(220px,1fr))", gap: 12 }}>
              <NarrativeSummaryCard title="Latest reporting narrative" summary={dashboard.narrative.reportSummary} href="/client/reports" actionLabel="Open reports" />
              <NarrativeSummaryCard title="Handoff narrative" summary={dashboard.narrative.handoffSummary} href="/client/handoffs" actionLabel="Open handoffs" />
              <NarrativeSummaryCard title="Campaign progress narrative" summary={dashboard.narrative.progressSummary} href="/client/campaigns" actionLabel="Open campaigns" />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 12 }}>
              <DashboardSection title="Campaign highlights" description="Active and approved campaign status snapshots">
                <DashboardWorkList items={dashboard.campaignHighlights} emptyLabel="No campaign highlights are currently visible." />
              </DashboardSection>

              <DashboardSection title="Recent handoff timeline" description="Most recent handoff updates and outcomes">
                <RecentChangesPanel items={dashboard.recentHandoffs} emptyLabel="No recent handoff activity." />
              </DashboardSection>
            </div>
          </>
        ) : null}

        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#ffffff", display: "grid", gap: 6 }}>
          <strong>Supporting navigation</strong>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <Link href="/client/campaigns">Campaigns</Link>
            <Link href="/client/reports">Reports</Link>
            <Link href="/client/handoffs">Handoffs</Link>
          </div>
        </article>
      </section>
    </SurfaceGuard>
  );
}
