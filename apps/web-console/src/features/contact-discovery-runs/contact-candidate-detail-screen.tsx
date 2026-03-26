"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CandidateEvidencePanel } from "@/components/ingestion/candidate-evidence-panel";
import { ReviewActionPanel } from "@/components/ingestion/review-action-panel";
import { SupportEvidenceBadges } from "@/components/ingestion/support-evidence-badges";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createContactDiscoveryRunsApi } from "@/features/contact-discovery-runs/api/contact-discovery-runs-api";
import { useApi } from "@/providers/api-provider";

export function ContactCandidateDetailScreen({ candidateId }: { candidateId: string }) {
  const api = useApi();
  const discoveryApi = useMemo(() => createContactDiscoveryRunsApi(api), [api]);
  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRecord(await discoveryApi.getCandidate(candidateId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load contact candidate detail");
    } finally {
      setLoading(false);
    }
  }, [candidateId, discoveryApi]);

  useEffect(() => {
    void load();
  }, [load]);

  const account = asObject(record?.account);
  const campaign = asObject(record?.campaign);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Contact candidate detail</h1>
      </header>
      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading contact candidate…</p> : null}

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
              <strong>Name:</strong> {`${asString(record.firstName, "")} ${asString(record.lastName, "")}`.trim() || "—"}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Email / verification:</strong> {asString(record.email)} / {asString(record.emailVerificationStatus)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Role / location:</strong> {asString(record.buyerRoleClassification)} / {asString(record.location)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Account:</strong> {asString(account.accountName, asString(record.accountId))}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Campaign:</strong> {asString(campaign.campaignName, asString(record.campaignId))}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Review reason:</strong> {asString(record.reviewReason)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Rejection reason:</strong> {asString(record.rejectionReason)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Created / Updated:</strong> {isoOrDash(record.createdAt)} / {isoOrDash(record.updatedAt)}
            </p>
          </article>

          <CandidateEvidencePanel sourceProvenance={record.sourceProvenance} inferredEvidence={record.sendabilityRecommendation} title="Evidence and recommendation" />

          <ReviewActionPanel
            onSubmit={async ({ action, reason }) => {
              await discoveryApi.reviewCandidate(candidateId, {
                action: action as "approve" | "reject" | "mark_duplicate" | "mark_invalid",
                reason
              });
              setNotice(`Review action applied: ${action}`);
              await load();
            }}
            approveLabel="approve"
            rejectLabel="reject"
            allowAdditional
          />
        </>
      ) : null}
    </section>
  );
}

