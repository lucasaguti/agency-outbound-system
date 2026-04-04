"use client";

import { useCallback, useEffect, useState } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { ClientSummaryHero } from "@/features/client-portal/ClientSummaryHero";
import { HandoffTimelineCard } from "@/features/client-portal/HandoffTimelineCard";
import { loadClientHandoffMilestones, type ClientHandoffMilestone } from "@/features/client-portal/client-handoffs-api";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { useApi } from "@/providers/api-provider";
import { useSession } from "@/providers/session-provider";

export function HandoffLogScreen() {
  const { session } = useSession();
  const api = useApi();

  const [items, setItems] = useState<ClientHandoffMilestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!session?.clientId) {
        throw new Error("Client context missing. Please log in again.");
      }
      setItems(await loadClientHandoffMilestones(api, session.clientId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load handoff timeline");
    } finally {
      setLoading(false);
    }
  }, [api, session?.clientId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <ClientSummaryHero
        title="Handoff timeline"
        subtitle="Milestone-oriented handoff updates with client-safe scheduling context."
        badge="Read-only handoff visibility"
      />

      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading handoff timeline…</p> : null}
      {!loading && items.length === 0 ? (
        <EmptyStatePanel
          state="awaiting_first_run"
          title="No handoff milestones visible yet"
          description="Client handoff timeline is ready, but no milestones are currently published for your campaigns."
          whyNow="Handoff timeline entries are emitted only after campaign progression reaches handoff-relevant states."
          whatChangesNext="When the first handoff milestone is recorded, this timeline automatically switches to event cards."
          nextSteps={[
            "Monitor active campaigns for qualified-reply and handoff transitions.",
            "Refresh after campaign status changes.",
            "Use report and campaign screens for interim readiness context."
          ]}
        />
      ) : null}

      {!loading && items.length > 0 ? (
        <div style={{ display: "grid", gap: 8 }}>
          {items.map((item) => (
            <HandoffTimelineCard
              key={item.id}
              title={item.title}
              stateLabel={item.stateLabel}
              scheduleLabel={item.scheduleLabel}
              updatedAt={item.updatedAt}
              note={item.note}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

