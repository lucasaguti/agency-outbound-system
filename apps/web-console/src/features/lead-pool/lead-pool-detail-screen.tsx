"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { StatusBadge } from "@/components/data-ops/status-badge";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asNumber, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createLeadPoolApi } from "@/features/lead-pool/api/lead-pool-api";
import { useApi } from "@/providers/api-provider";

function warningExplanation(status: string): string {
  if (status === "EXHAUSTED") return "No remaining eligible contacts in scope. Campaign requires new sourcing or scope reset.";
  if (status === "CONSTRAINED") return "Remaining reachable population is critically low; prioritize replenishment and suppression review.";
  if (status === "WATCH") return "Lead-pool is trending low; monitor remaining estimates and cooldown pressure.";
  return "Lead-pool is currently within normal range.";
}

export function LeadPoolDetailScreen({ snapshotId }: { snapshotId: string }) {
  const api = useApi();
  const leadPoolApi = useMemo(() => createLeadPoolApi(api), [api]);

  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRecord(await leadPoolApi.get(snapshotId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load lead-pool snapshot detail");
    } finally {
      setLoading(false);
    }
  }, [leadPoolApi, snapshotId]);

  useEffect(() => {
    void load();
  }, [load]);

  const campaign = asObject(record?.campaign);
  const warning = asString(record?.warningStatus, "unknown");

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Lead-pool snapshot detail</h1>
      </header>
      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading snapshot detail…</p> : null}

      {!loading && record ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Snapshot metrics</h2>
            <p style={{ margin: "4px 0" }}>
              <strong>Campaign:</strong> {asString(campaign.campaignName, asString(record.campaignId))}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Captured at:</strong> {isoOrDash(record.capturedAt)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Estimated total accounts:</strong> {asString(String(record.estimatedTotalAccountsInScope ?? "—"))}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Accounts contacted / remaining:</strong> {asNumber(record.accountsContactedCount)} / {asString(String(record.accountsRemainingEstimate ?? "—"))}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Contacts contacted / remaining:</strong> {asNumber(record.contactsContactedCount)} / {asNumber(record.contactsRemainingEstimate)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Cooldown population count:</strong> {asNumber(record.cooldownPopulationCount)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Warning status:</strong> <StatusBadge status={warning} />
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Reply saturation indicator:</strong> {asString(String(record.replySaturationIndicator))}
            </p>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Exhaustion interpretation</h2>
            <p style={{ margin: 0 }}>{warningExplanation(warning)}</p>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Related controls</h2>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              <li>
                <Link href="/operator/accounts">Open account surfaces</Link>
              </li>
              <li>
                <Link href="/operator/contacts">Open contact surfaces</Link>
              </li>
              <li>
                <Link href="/admin/campaigns">Open campaign controls</Link>
              </li>
            </ul>
          </article>
        </>
      ) : null}
    </section>
  );
}

