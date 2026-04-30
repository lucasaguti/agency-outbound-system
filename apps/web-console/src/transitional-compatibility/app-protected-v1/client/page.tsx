"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { SurfaceGuard } from "@/components/auth/surface-guard";
import { DashboardMetricStrip } from "@/components/dashboard/DashboardMetricStrip";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { CampaignProgressCard } from "@/features/client-portal/CampaignProgressCard";
import { ClientNarrativeCard } from "@/features/client-portal/ClientNarrativeCard";
import { ClientSummaryHero } from "@/features/client-portal/ClientSummaryHero";
import { MilestoneList } from "@/features/client-portal/MilestoneList";
import { ReportPreviewCard } from "@/features/client-portal/ReportPreviewCard";
import { loadClientHomeView, type ClientHomeViewModel } from "@/features/client-portal/client-home-api";
import { useApi } from "@/providers/api-provider";
import { useSession } from "@/providers/session-provider";

export default function ClientSurfacePage() {
  const request = useApi();
  const { session } = useSession();
  const [dashboard, setDashboard] = useState<ClientHomeViewModel | null>(null);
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
      const next = await loadClientHomeView(request, session.clientId);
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
            <h1 style={{ margin: 0 }}>Client Transparency Portal</h1>
            <p style={{ marginTop: 6, marginBottom: 0 }}>Progress, milestones, and reports in a read-only client-safe experience.</p>
          </div>
          <button type="button" onClick={() => void load()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </header>

        <ClientSummaryHero
          title="Client Performance Overview"
          subtitle="Recent progress, handoff milestones, and report summaries in a read-only transparency portal."
          badge="Read-only visibility"
        />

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

            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 12 }}>
              <ReportPreviewCard
                title={dashboard.latestReportPreview.title}
                summary={dashboard.latestReportPreview.summary}
                href={dashboard.latestReportPreview.href}
                available={dashboard.latestReportPreview.available}
              />
              <div style={{ display: "grid", gap: 8 }}>
                {dashboard.narratives.map((item) => (
                  <ClientNarrativeCard key={item.id} title={item.title} summary={item.summary} href={item.href} actionLabel={item.actionLabel} />
                ))}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 12 }}>
              <DashboardSection title="Active campaign progress" description="Current status and most recent movement">
                <div style={{ display: "grid", gap: 8 }}>
                  {dashboard.campaignProgress.length === 0 ? <p style={{ margin: 0 }}>No active campaigns are currently visible.</p> : null}
                  {dashboard.campaignProgress.map((item) => (
                    <CampaignProgressCard
                      key={item.id}
                      campaignName={item.campaignName}
                      status={item.status}
                      recentActivity={item.recentActivity}
                      href={item.href}
                    />
                  ))}
                </div>
              </DashboardSection>

              <DashboardSection title="Recent milestones" description="What changed since your last check">
                <MilestoneList items={dashboard.milestones} emptyLabel="No recent milestones are currently visible." />
              </DashboardSection>
            </div>

            <DashboardSection title="Report shortcuts" description="Quick access to recent report summaries and downloads">
              <div style={{ display: "grid", gap: 8 }}>
                {dashboard.reportShortcuts.length === 0 ? <p style={{ margin: 0 }}>No reports have been generated yet.</p> : null}
                {dashboard.reportShortcuts.map((item) => (
                  <article key={item.id} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 10, background: "#ffffff" }}>
                    <strong>{item.label}</strong>
                    <p style={{ margin: "6px 0", color: "#4b5563" }}>{item.description}</p>
                    <Link href={item.href}>Open report summary</Link>
                  </article>
                ))}
              </div>
            </DashboardSection>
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
