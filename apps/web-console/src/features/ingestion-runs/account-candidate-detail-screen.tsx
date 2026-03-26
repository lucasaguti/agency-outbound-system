"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CandidateEvidencePanel } from "@/components/ingestion/candidate-evidence-panel";
import { SupportEvidenceBadges } from "@/components/ingestion/support-evidence-badges";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createIngestionRunsApi } from "@/features/ingestion-runs/api/ingestion-runs-api";
import { useApi } from "@/providers/api-provider";

export function AccountCandidateDetailScreen({ candidateId }: { candidateId: string }) {
  const api = useApi();
  const ingestionApi = useMemo(() => createIngestionRunsApi(api), [api]);
  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRecord(await ingestionApi.getCandidate(candidateId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load account candidate detail");
    } finally {
      setLoading(false);
    }
  }, [candidateId, ingestionApi]);

  useEffect(() => {
    void load();
  }, [load]);

  const linkedAccount = asObject(record?.linkedAccount);
  const campaign = asObject(record?.campaign);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Account candidate detail</h1>
      </header>
      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading account candidate…</p> : null}

      {!loading && record ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Candidate profile</h2>
            <p style={{ margin: "4px 0" }}>
              <strong>Candidate ID:</strong> {asString(record.id)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Status:</strong>
            </p>
            <SupportEvidenceBadges status={record.status} llmAssistStatus={record.llmAssistStatus} supportStatus={record.requiredFieldSupportStatus} />
            <p style={{ margin: "4px 0" }}>
              <strong>Account:</strong> {asString(record.accountName)} ({asString(record.websiteOrDomain)})
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Geography:</strong> {asString(record.geography)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Type / Segment:</strong> {asString(record.accountType)} / {asString(record.industrySegment)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Source confidence:</strong> {asString(record.sourceConfidence)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Linked account:</strong> {asString(linkedAccount.accountName, asString(record.linkedAccountId))}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Campaign:</strong> {asString(campaign.campaignName, asString(record.campaignId))}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Created / Updated:</strong> {isoOrDash(record.createdAt)} / {isoOrDash(record.updatedAt)}
            </p>
          </article>

          <CandidateEvidencePanel sourceProvenance={record.sourceProvenance} inferredEvidence={record.llmEvidenceSummary} title="Provenance and evidence" />
        </>
      ) : null}
    </section>
  );
}

