"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createCampaignEconomicsApi, type CampaignEconomicsSnapshotRecord } from "./api/campaign-economics-api";

function display(value: unknown, fallback = "n/a"): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

export function CampaignEconomicsSnapshotDetailScreen({
  campaignId,
  snapshotId,
  basePath
}: {
  campaignId: string;
  snapshotId: string;
  basePath: string;
}) {
  const api = useApi();
  const economicsApi = useMemo(() => createCampaignEconomicsApi(api), [api]);

  const [record, setRecord] = useState<CampaignEconomicsSnapshotRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRecord(await economicsApi.getSnapshot(snapshotId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load economics snapshot detail");
    } finally {
      setLoading(false);
    }
  }, [economicsApi, snapshotId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Economics snapshot detail</h1>
        <small>
          snapshotId: {snapshotId} · campaignId: {campaignId} · <Link href={basePath}>Back to economics</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading economics snapshot…</p> : null}
      {!loading && !record ? (
        <EmptyStatePanel
          state="no_data_yet"
          title="Snapshot detail is not available"
          description="The requested economics snapshot is not currently visible on this surface."
          whyNow="The snapshot may not exist yet, or visibility can be constrained by campaign/client scope."
          whatChangesNext="Once a persisted snapshot exists and is visible, full metadata and metrics load automatically."
        />
      ) : null}

      {!loading && record ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Snapshot metadata</h2>
            <div>Snapshot id: {asString(record.id, "n/a")}</div>
            <div>Campaign id: {asString(record.campaignId, "n/a")}</div>
            <div>Period start: {asString(record.periodStart, "n/a")}</div>
            <div>Period end: {asString(record.periodEnd, "n/a")}</div>
            <div>Created at: {asString(record.createdAt, "n/a")}</div>
            <div>Dry run: {String(Boolean(record.dryRun))}</div>
            {Boolean(record.dryRun) ? (
              <EmptyStatePanel
                state="read_only_canary"
                title="Dry-run snapshot"
                description="This record reflects analysis-first output and may not represent a persisted production baseline."
                whyNow="Dry-run mode is used to validate assumptions before committing economics history."
                whatChangesNext="Generate a non-dry-run snapshot to establish persisted baseline reporting."
              />
            ) : null}
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Volume and conversion metrics</h2>
            <div>Emails sent: {display(record.emailsSent, "0")}</div>
            <div>Reply count: {display(record.replyCount, "0")}</div>
            <div>Qualified reply count: {display(record.qualifiedReplyCount, "0")}</div>
            <div>Handoff count: {display(record.handoffCount, "0")}</div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Cost model breakdown</h2>
            <div>Infra cost estimate: {display(record.infraCostEstimate)}</div>
            <div>Data cost estimate: {display(record.dataCostEstimate)}</div>
            <div>Verification cost estimate: {display(record.verificationCostEstimate)}</div>
            <div>Tooling cost estimate: {display(record.toolingCostEstimate)}</div>
            <div>Estimated total cost: {display(record.estimatedTotalCost)}</div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Efficiency metrics</h2>
            <div>Estimated cost per reply: {display(record.estimatedCostPerReply)}</div>
            <div>Estimated cost per qualified reply: {display(record.estimatedCostPerQualifiedReply)}</div>
            <div>Estimated cost per handoff: {display(record.estimatedCostPerHandoff)}</div>
          </article>
        </>
      ) : null}
    </section>
  );
}

