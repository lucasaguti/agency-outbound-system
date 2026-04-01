"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createIngestionResearchApi } from "@/features/ingestion-research/api/ingestion-research-api";
import { useApi } from "@/providers/api-provider";

export function SeedProfileDetailScreen({
  profileId,
  runBasePath
}: {
  profileId: string;
  runBasePath: "/operator/ingestion/research/runs" | "/admin/ingestion/research/runs";
}) {
  const api = useApi();
  const researchApi = useMemo(() => createIngestionResearchApi(api), [api]);

  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await researchApi.getSeedProfile(profileId);
      setRecord(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load seed profile");
    } finally {
      setLoading(false);
    }
  }, [profileId, researchApi]);

  useEffect(() => {
    void load();
  }, [load]);

  async function runSeedProfile() {
    setRunning(true);
    setError(null);
    setNotice(null);
    try {
      const run = await researchApi.runSeedProfile(profileId, {});
      setNotice(`Seed-guided run queued: ${asString(run.id)}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to queue seed-guided run");
    } finally {
      setRunning(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Seed profile detail</h1>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading seed profile…</p> : null}

      {!loading && record ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <strong>Profile status</strong>
            <small>ID: {asString(record.id)}</small>
            <small>Status: {asString(record.status)}</small>
            <small>Client: {asString(record.clientId)}</small>
            <small>Campaign: {asString(record.campaignId)}</small>
            <small>Source type: {asString(record.sourceType)}</small>
            <small>Source label: {asString(record.sourceLabel)}</small>
            <small>Source ref: {asString(record.sourceRef)}</small>
            <small>Created: {isoOrDash(record.createdAt)}</small>
            <button type="button" onClick={() => void runSeedProfile()} disabled={running}>
              {running ? "Queueing…" : "Run seed-guided research"}
            </button>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <strong>Research runs</strong>
            {asArray(record.researchRuns).length === 0 ? <small>No runs for this seed profile.</small> : null}
            {asArray(record.researchRuns).map((item, index) => {
              const row = asObject(item);
              const runId = asString(row.id, `run-${index}`);
              return (
                <div key={runId} style={{ display: "grid", gap: 2, borderTop: "1px solid #f3f4f6", paddingTop: 8 }}>
                  <small>
                    {runId} · {asString(row.status)} · {asString(row.laneType)} · {isoOrDash(row.createdAt)}
                  </small>
                  <Link href={`${runBasePath}/${runId}`}>Open run detail</Link>
                </div>
              );
            })}
          </article>
        </>
      ) : null}
    </section>
  );
}

