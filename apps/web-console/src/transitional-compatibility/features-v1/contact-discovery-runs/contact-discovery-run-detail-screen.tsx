"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { IngestionLifecycleTimeline } from "@/components/ingestion/ingestion-lifecycle-timeline";
import { RunStatusCard } from "@/components/ingestion/run-status-card";
import { RunSummaryCounters } from "@/components/ingestion/run-summary-counters";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createContactDiscoveryRunsApi } from "@/features/contact-discovery-runs/api/contact-discovery-runs-api";
import { useApi } from "@/providers/api-provider";

export function ContactDiscoveryRunDetailScreen({
  runId,
  candidateBasePath
}: {
  runId: string;
  candidateBasePath: "/operator/ingestion/contact-candidates" | "/admin/ingestion/contact-candidates";
}) {
  const api = useApi();
  const discoveryApi = useMemo(() => createContactDiscoveryRunsApi(api), [api]);

  const [run, setRun] = useState<Record<string, unknown> | null>(null);
  const [candidates, setCandidates] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [runData, candidateData] = await Promise.all([discoveryApi.get(runId), discoveryApi.listCandidates(runId, { limit: 250 })]);
      setRun(runData);
      setCandidates(candidateData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load contact discovery run detail");
    } finally {
      setLoading(false);
    }
  }, [discoveryApi, runId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Contact discovery run detail</h1>
      </header>
      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading run detail…</p> : null}

      {!loading && run ? (
        <>
          <RunStatusCard run={run} title="Run status" />
          <RunSummaryCounters counters={run.countersSummary} />
          <IngestionLifecycleTimeline stage="contact_discovery" />

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Contact candidates</h2>
            {candidates.length === 0 ? <p style={{ marginBottom: 0 }}>No candidates in this run.</p> : null}
            {candidates.length > 0 ? (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: "left", padding: 8 }}>Candidate</th>
                      <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                      <th style={{ textAlign: "left", padding: 8 }}>Name</th>
                      <th style={{ textAlign: "left", padding: 8 }}>Email</th>
                      <th style={{ textAlign: "left", padding: 8 }}>Verification</th>
                      <th style={{ textAlign: "left", padding: 8 }}>Account</th>
                      <th style={{ textAlign: "left", padding: 8 }}>Created</th>
                      <th style={{ textAlign: "left", padding: 8 }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {asArray(candidates).map((row, index) => {
                      const account = asObject(row.account);
                      return (
                        <tr key={asString(row.id, `contact-cand-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                          <td style={{ padding: 8 }}>{asString(row.id)}</td>
                          <td style={{ padding: 8 }}>{asString(row.status)}</td>
                          <td style={{ padding: 8 }}>{`${asString(row.firstName, "")} ${asString(row.lastName, "")}`.trim() || "—"}</td>
                          <td style={{ padding: 8 }}>{asString(row.email)}</td>
                          <td style={{ padding: 8 }}>{asString(row.emailVerificationStatus)}</td>
                          <td style={{ padding: 8 }}>{asString(account.accountName, asString(row.accountId))}</td>
                          <td style={{ padding: 8 }}>{isoOrDash(row.createdAt)}</td>
                          <td style={{ padding: 8 }}>
                            <Link href={`${candidateBasePath}/${asString(row.id, "")}`}>Open</Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : null}
          </article>
        </>
      ) : null}
    </section>
  );
}

