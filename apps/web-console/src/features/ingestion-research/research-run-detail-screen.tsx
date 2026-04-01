"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { createIngestionResearchApi } from "@/features/ingestion-research/api/ingestion-research-api";
import { useApi } from "@/providers/api-provider";

export function ResearchRunDetailScreen({ runId }: { runId: string }) {
  const api = useApi();
  const researchApi = useMemo(() => createIngestionResearchApi(api), [api]);

  const [run, setRun] = useState<Record<string, unknown> | null>(null);
  const [evidence, setEvidence] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [rerunReason, setRerunReason] = useState("");
  const [rerunning, setRerunning] = useState(false);
  const [duplicateAccounts, setDuplicateAccounts] = useState<Record<string, unknown>[]>([]);
  const [duplicateContacts, setDuplicateContacts] = useState<Record<string, unknown>[]>([]);
  const [provenanceCount, setProvenanceCount] = useState<number>(0);
  const [candidateGeoStatus, setCandidateGeoStatus] = useState<string>("-");
  const [candidateGeoMode, setCandidateGeoMode] = useState<string>("-");
  const [candidateSendability, setCandidateSendability] = useState<string>("-");
  const [candidateSendabilityBlockers, setCandidateSendabilityBlockers] = useState<string>("-");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [runData, evidenceData, dupAccounts, dupContacts] = await Promise.all([
        researchApi.getRun(runId),
        researchApi.getRunEvidence(runId),
        researchApi.listDuplicateAccounts({ limit: 20 }),
        researchApi.listDuplicateContacts({ limit: 20 })
      ]);
      setRun(runData);
      setEvidence(evidenceData);
      setDuplicateAccounts(dupAccounts);
      setDuplicateContacts(dupContacts);

      const firstAccount = asObject(asArray(runData.accountHypotheses)[0]);
      const firstContact = asObject(asArray(runData.contactHypotheses)[0]);
      if (asString(firstAccount.id).length > 0) {
        const provenance = await researchApi.getProvenance({
          candidateType: "ACCOUNT_HYPOTHESIS",
          candidateId: asString(firstAccount.id)
        });
        setProvenanceCount(provenance.length);

        const [geoRows, sendability] = await Promise.all([
          researchApi.getCandidateGeography({
            candidateType: "ACCOUNT_HYPOTHESIS",
            candidateId: asString(firstAccount.id)
          }),
          researchApi.getCandidateSendability({
            candidateType: "ACCOUNT_HYPOTHESIS",
            candidateId: asString(firstAccount.id)
          })
        ]);
        const latestGeo = asObject(asArray(geoRows)[0]);
        setCandidateGeoStatus(asString(latestGeo.status, "-"));
        setCandidateGeoMode(asString(latestGeo.verificationMode, "-"));
        setCandidateSendability(asString(asObject(sendability).approved));
        setCandidateSendabilityBlockers(asArray(asObject(sendability).blockers).map((item) => asString(item)).filter(Boolean).join(", ") || "-");
      } else if (asString(firstContact.id).length > 0) {
        const provenance = await researchApi.getProvenance({
          candidateType: "CONTACT_HYPOTHESIS",
          candidateId: asString(firstContact.id)
        });
        setProvenanceCount(provenance.length);

        const [geoRows, sendability] = await Promise.all([
          researchApi.getCandidateGeography({
            candidateType: "CONTACT_HYPOTHESIS",
            candidateId: asString(firstContact.id)
          }),
          researchApi.getCandidateSendability({
            candidateType: "CONTACT_HYPOTHESIS",
            candidateId: asString(firstContact.id)
          })
        ]);
        const latestGeo = asObject(asArray(geoRows)[0]);
        setCandidateGeoStatus(asString(latestGeo.status, "-"));
        setCandidateGeoMode(asString(latestGeo.verificationMode, "-"));
        setCandidateSendability(asString(asObject(sendability).approved));
        setCandidateSendabilityBlockers(asArray(asObject(sendability).blockers).map((item) => asString(item)).filter(Boolean).join(", ") || "-");
      } else {
        setProvenanceCount(0);
        setCandidateGeoStatus("-");
        setCandidateGeoMode("-");
        setCandidateSendability("-");
        setCandidateSendabilityBlockers("-");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load research run detail");
    } finally {
      setLoading(false);
    }
  }, [researchApi, runId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onRerun(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rerunReason.trim().length < 3) {
      setError("Rerun reason must be at least 3 characters");
      return;
    }
    setRerunning(true);
    setError(null);
    setNotice(null);
    try {
      await researchApi.rerun(runId, {
        rerunReason,
        rerunKind: "operator_forced_rerun",
        forceRerun: true
      });
      setNotice("Rerun queued");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rerun research");
    } finally {
      setRerunning(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Research run detail</h1>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading research run…</p> : null}

      {!loading && run ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <strong>Run status</strong>
            <small>Run ID: {asString(run.id)}</small>
            <small>Status: {asString(run.status)}</small>
            <small>Lane: {asString(run.laneType)}</small>
            <small>Client: {asString(run.clientId)}</small>
            <small>Campaign: {asString(run.campaignId)}</small>
            <small>Seed profile: {asString(run.seedResearchProfileId)}</small>
            <small>Created: {isoOrDash(run.createdAt)}</small>
            <small>Started: {isoOrDash(run.startedAt)}</small>
            <small>Completed: {isoOrDash(run.completedAt)}</small>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <strong>Runtime evidence</strong>
            <small>Provider: {asString(evidence?.provider)}</small>
            <small>Model: {asString(evidence?.modelName)}</small>
            <small>Request ID: {asString(evidence?.requestId)}</small>
            <small>Job ID: {asString(evidence?.workerJobId)}</small>
            <small>Prompt version: {asString(evidence?.promptVersion)}</small>
            <small>Geo verification prompt version: {asString(evidence?.geoVerificationPromptVersion)}</small>
            <small>Tool policy version: {asString(evidence?.toolPolicyVersion)}</small>
            <small>Output schema version: {asString(evidence?.outputSchemaVersion)}</small>
            <small>Confidence schema version: {asString(evidence?.confidenceSchemaVersion)}</small>
            <small>Contract validation status: {asString(evidence?.contractValidationStatus)}</small>
            <small>Contract failure reason: {asString(evidence?.contractFailureReason)}</small>
            <small>Structured output status: {asString(evidence?.structuredOutputStatus)}</small>
            <small>Duration ms: {asString(evidence?.durationMs)}</small>
            <small>Attempt count: {asString(evidence?.attemptCount)}</small>
            <small>Review recommendation: {asString(evidence?.reviewRecommendation)}</small>
            <small>Last error: {asString(evidence?.lastError)}</small>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <strong>Hypothesis summary</strong>
            <small>Accounts: {asArray(run.accountHypotheses).length}</small>
            <small>Contacts: {asArray(run.contactHypotheses).length}</small>
            <small>Geography assessments: {asArray(run.geographyAssessments).length}</small>
            <small>Duplicate account decisions (global): {duplicateAccounts.length}</small>
            <small>Duplicate contact decisions (global): {duplicateContacts.length}</small>
            <small>Provenance rows (sample candidate): {provenanceCount}</small>
            <small>Geography status (sample candidate): {candidateGeoStatus}</small>
            <small>Geography mode (sample candidate): {candidateGeoMode}</small>
            <small>Sendability approved (sample candidate): {candidateSendability}</small>
            <small>Sendability blockers (sample candidate): {candidateSendabilityBlockers}</small>
          </article>

          <form onSubmit={onRerun} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <strong>Rerun</strong>
            <label>
              Reason
              <br />
              <input value={rerunReason} onChange={(e) => setRerunReason(e.target.value)} required disabled={rerunning} />
            </label>
            <button type="submit" disabled={rerunning}>{rerunning ? "Queuing rerun…" : "Rerun with reason"}</button>
          </form>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <strong>Geography</strong>
            {asArray(run.geographyAssessments).length === 0 ? <small>No geography assessments.</small> : null}
            {asArray(run.geographyAssessments).map((item, index) => {
              const row = asObject(item);
              return (
                <small key={asString(row.id, `geo-${index}`)}>
                  {asString(row.targetType)} · {asString(row.status)} · {asString(row.geographyInput)}
                </small>
              );
            })}
          </article>
        </>
      ) : null}
    </section>
  );
}

