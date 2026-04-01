"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asObject, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createClientsApi } from "./api/clients-api";
import { inferOnboardingState, OnboardingStateBadge } from "./client-readiness-badges";

type ReadinessStep = {
  key: string;
  label: string;
  status: "NOT_STARTED" | "IN_PROGRESS" | "BLOCKED" | "COMPLETE" | string;
  blockers: string[];
  nextActions: string[];
  supportingEntityIds?: string[];
};

function stepTone(status: string): { border: string; background: string } {
  if (status === "COMPLETE") return { border: "#86efac", background: "#f0fdf4" };
  if (status === "BLOCKED") return { border: "#fdba74", background: "#fff7ed" };
  if (status === "IN_PROGRESS") return { border: "#fde68a", background: "#fefce8" };
  return { border: "#d1d5db", background: "#f9fafb" };
}

function hrefForStep(key: string): string {
  if (key === "CLIENT_RECORD") return "/admin/clients";
  if (key === "CLIENT_PROFILE") return "/admin/campaigns/new";
  if (key === "SENDING_IDENTITY") return "/admin/sending-identities";
  if (key === "QUALIFICATION_MAPPING") return "/admin/qualification";
  return "/admin/campaigns";
}

export function ClientOnboardingScreen({ clientId }: { clientId: string }) {
  const api = useApi();
  const clientsApi = useMemo(() => createClientsApi(api), [api]);

  const [snapshot, setSnapshot] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<MutationEvidence | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSnapshot(await clientsApi.getOnboarding(clientId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load onboarding snapshot");
    } finally {
      setLoading(false);
    }
  }, [clientId, clientsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  const client = asObject(snapshot?.client);
  const readiness = asObject(snapshot?.readiness);
  const steps = asArray(readiness.steps) as Array<Record<string, unknown>>;
  const blockerCount = Number(readiness.blockerCount ?? 0);
  const completedStepCount = Number(readiness.completedStepCount ?? 0);
  const totalStepCount = Number(readiness.totalStepCount ?? steps.length);
  const overallStatus = asString(readiness.overallStatus, inferOnboardingState(client));
  const primaryNextAction = asString(readiness.primaryNextAction, "Continue onboarding");
  const recentEvidence = asArray(snapshot?.recentEvidence);

  async function onRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    setError(null);
    setNotice(null);
    try {
      const next = await clientsApi.refreshOnboarding(clientId);
      setSnapshot(next);
      setNotice("Onboarding readiness refreshed from live domain state.");
      setEvidence(getMutationEvidence(next));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to refresh onboarding snapshot");
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
        <div>
        <h1 style={{ margin: 0 }}>Client onboarding workspace</h1>
        <small>
          clientId: {clientId} · <Link href={`/admin/clients/${encodeURIComponent(clientId)}`}>Back to client detail</Link>
        </small>
        </div>
        <button type="button" onClick={() => void onRefresh()} disabled={refreshing || loading}>
          {refreshing ? "Refreshing…" : "Refresh readiness"}
        </button>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} evidence={evidence} />
      {loading ? <p>Loading onboarding snapshot…</p> : null}

      {!loading && snapshot ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Readiness header</h2>
            <div>Client: {asString(client.displayName)}</div>
            <div>
              State: <OnboardingStateBadge state={overallStatus as "NOT_STARTED" | "IN_PROGRESS" | "BLOCKED" | "READY" | "LIVE"} />
            </div>
            <div>Completed steps: {completedStepCount}/{totalStepCount}</div>
            <div>Blockers: {blockerCount}</div>
            <div>Primary next action: {primaryNextAction}</div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Blocker summary</h2>
            {steps.every((step) => asArray(step.blockers).length === 0) ? <p style={{ margin: 0 }}>No active blockers.</p> : null}
            {steps
              .filter((step) => asArray(step.blockers).length > 0)
              .map((step, index) => (
                <div key={`${asString(step.key)}-${index}`} style={{ borderTop: "1px solid #f3f4f6", paddingTop: 8 }}>
                  <strong>{asString(step.label)}</strong>
                  <ul style={{ marginTop: 6, marginBottom: 0 }}>
                    {asArray(step.blockers).map((item, blockerIndex) => (
                      <li key={`${asString(step.key)}-blocker-${blockerIndex}`}>{asString(item)}</li>
                    ))}
                  </ul>
                </div>
              ))}
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Onboarding steps</h2>
            {steps.map((step, index) => {
              const record = step as ReadinessStep;
              const tone = stepTone(record.status);
              return (
                <article
                  key={record.key || `step-${index}`}
                  style={{ border: `1px solid ${tone.border}`, background: tone.background, borderRadius: 8, padding: 10, display: "grid", gap: 6 }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                    <strong>{record.label}</strong>
                    <small>{record.status}</small>
                  </div>
                  {record.blockers.length > 0 ? (
                    <ul style={{ marginTop: 0, marginBottom: 0 }}>
                      {record.blockers.map((blocker, blockerIndex) => (
                        <li key={`${record.key}-b-${blockerIndex}`}>{blocker}</li>
                      ))}
                    </ul>
                  ) : (
                    <small>No blockers.</small>
                  )}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {record.nextActions.map((action, actionIndex) => (
                      <Link key={`${record.key}-a-${actionIndex}`} href={hrefForStep(record.key)}>
                        {action}
                      </Link>
                    ))}
                  </div>
                </article>
              );
            })}
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Dependency flow</h2>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              {steps.map((step, index) => (
                <>
                  <span key={`flow-${asString(step.key)}-${index}`}>{asString(step.label)}</span>
                  {index < steps.length - 1 ? <span key={`flow-arrow-${index}`}>→</span> : null}
                </>
              ))}
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Mutation evidence</h2>
            {recentEvidence.length === 0 ? <p style={{ margin: 0 }}>No recent evidence entries.</p> : null}
            {recentEvidence.map((event, index) => (
              <div key={asString(event.id, `event-${index}`)} style={{ borderTop: index ? "1px solid #f3f4f6" : "none", paddingTop: index ? 8 : 0 }}>
                <div>{asString(event.eventType)}</div>
                <small>
                  {asString(event.entityType)}:{asString(event.entityId)} · {asString(event.timestamp)}
                </small>
              </div>
            ))}
          </article>
        </>
      ) : null}
    </section>
  );
}

