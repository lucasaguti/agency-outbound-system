"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { IngestionLifecycleTimeline } from "@/components/ingestion/ingestion-lifecycle-timeline";
import { RunStatusCard } from "@/components/ingestion/run-status-card";
import { RunSummaryCounters } from "@/components/ingestion/run-summary-counters";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createIngestionRunsApi } from "@/features/ingestion-runs/api/ingestion-runs-api";
import { useApi } from "@/providers/api-provider";

export function IngestionRunDetailScreen({
  runId,
  candidateBasePath
}: {
  runId: string;
  candidateBasePath: "/operator/ingestion/account-candidates" | "/admin/ingestion/account-candidates";
}) {
  const api = useApi();
  const ingestionApi = useMemo(() => createIngestionRunsApi(api), [api]);

  const [run, setRun] = useState<Record<string, unknown> | null>(null);
  const [candidates, setCandidates] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [runData, candidateData] = await Promise.all([
        ingestionApi.get(runId),
        ingestionApi.listCandidates(runId, { limit: 200 })
      ]);
      setRun(runData);
      setCandidates(candidateData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ingestion run detail");
    } finally {
      setLoading(false);
    }
  }, [ingestionApi, runId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Account ingestion run detail</h1>
      </header>
      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading run detail…</p> : null}

      {!loading && run ? (
        <>
          <RunStatusCard run={run} title="Run status" />
          <RunSummaryCounters counters={run.countersSummary} />
          <IngestionLifecycleTimeline stage="account_ingestion" />

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Account candidates</h2>
            {candidates.length === 0 ? <p style={{ marginBottom: 0 }}>No candidates in this run.</p> : null}
            {candidates.length > 0 ? (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: "left", padding: 8 }}>Candidate</th>
                      <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                      <th style={{ textAlign: "left", padding: 8 }}>Account</th>
                      <th style={{ textAlign: "left", padding: 8 }}>Domain</th>
                      <th style={{ textAlign: "left", padding: 8 }}>Confidence</th>
                      <th style={{ textAlign: "left", padding: 8 }}>Created</th>
                      <th style={{ textAlign: "left", padding: 8 }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {asArray(candidates).map((row, index) => {
                      const linked = asObject(row.linkedAccount);
                      return (
                        <tr key={asString(row.id, `acc-cand-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                          <td style={{ padding: 8 }}>{asString(row.id)}</td>
                          <td style={{ padding: 8 }}>{asString(row.status)}</td>
                          <td style={{ padding: 8 }}>{asString(row.accountName, asString(linked.accountName))}</td>
                          <td style={{ padding: 8 }}>{asString(row.websiteOrDomain)}</td>
                          <td style={{ padding: 8 }}>{asString(row.sourceConfidence)}</td>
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

