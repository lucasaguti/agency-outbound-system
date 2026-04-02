"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createSequenceEnrollmentsApi, type SequenceEnrollmentRecord } from "./api/sequence-enrollments-api";

export function SequenceEnrollmentDetailScreen({
  enrollmentId,
  basePath
}: {
  enrollmentId: string;
  basePath: string;
}) {
  const api = useApi();
  const sequenceEnrollmentsApi = useMemo(() => createSequenceEnrollmentsApi(api), [api]);

  const [record, setRecord] = useState<SequenceEnrollmentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [guidance, setGuidance] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<MutationEvidence | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const detail = await sequenceEnrollmentsApi.get(enrollmentId);
      setRecord(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sequence enrollment detail");
    } finally {
      setLoading(false);
    }
  }, [enrollmentId, sequenceEnrollmentsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  async function enqueueDueWork() {
    if (mutating) return;
    setMutating(true);
    setError(null);
    setNotice(null);
    setGuidance(null);
    setEvidence(null);
    try {
      const result = await sequenceEnrollmentsApi.enqueueDueWork({
        reason: `detail:${enrollmentId}`
      });
      setNotice("Due-work enqueue requested.");
      setGuidance("Use references to verify worker execution and downstream sequence state updates.");
      setEvidence(getMutationEvidence(result));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to enqueue due work");
      setGuidance("Retry after runtime queue/API dependencies are healthy.");
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setMutating(false);
    }
  }

  const campaign = (record?.campaign ?? {}) as Record<string, unknown>;
  const contact = (record?.contact ?? {}) as Record<string, unknown>;
  const sendingIdentity = (record?.sendingIdentity ?? {}) as Record<string, unknown>;

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Sequence enrollment detail</h1>
        <small>
          enrollmentId: {enrollmentId} · <Link href={basePath}>Back to sequence enrollments</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} guidance={guidance} evidence={evidence} />
      {loading ? <p>Loading sequence enrollment…</p> : null}

      {!loading && record ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Lifecycle and due state</h2>
            <div>Status: {asString(record.status, "n/a")}</div>
            <div>Current step: {String(record.currentStepNumber ?? 0)}</div>
            <div>Max steps: {String(record.maxSteps ?? "?")}</div>
            <div>Next send at: {asString(record.nextSendAt, "n/a")}</div>
            <div>Last send at: {asString(record.lastSendAt, "n/a")}</div>
            <div>Freeze-window block flag: {String(Boolean(record.freezeWindowBlockFlag))}</div>
            <div>Updated: {asString(record.updatedAt, "n/a")}</div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Temporal override summary</h2>
            <div>Allowed send days: {Array.isArray(record.allowedSendDays) ? record.allowedSendDays.join(", ") : "n/a"}</div>
            <div>Window: {asString(record.sendWindowLocalStart, "--:--")} - {asString(record.sendWindowLocalEnd, "--:--")}</div>
            <div>Recipient timezone: {asString(record.recipientTimezone, "n/a")}</div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Campaign/contact context</h2>
            <div>Campaign: {asString(campaign.campaignName, asString(record.campaignId, "n/a"))}</div>
            <div>Campaign status: {asString(campaign.status, "n/a")}</div>
            <div>Contact: {asString(contact.email, asString(record.contactId, "n/a"))}</div>
            <div>Contact timezone: {asString(contact.timezone, "n/a")}</div>
            <div>Sending identity: {asString(sendingIdentity.fromEmail, asString(record.sendingIdentityId, "n/a"))}</div>
            <div>Sending identity status: {asString(sendingIdentity.status, "n/a")}</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href={`/admin/campaigns/${encodeURIComponent(asString(record.campaignId, ""))}`}>Open campaign detail</Link>
              <Link href={`/admin/campaigns/${encodeURIComponent(asString(record.campaignId, ""))}/economics`}>Open campaign economics</Link>
              <Link href={`/admin/suppressions?campaignId=${encodeURIComponent(asString(record.campaignId, ""))}&contactId=${encodeURIComponent(asString(record.contactId, ""))}`}>Open suppressions for campaign/contact</Link>
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Operations</h2>
            <p style={{ margin: 0 }}>Use enqueue due work when processing appears delayed and operational queue nudging is needed.</p>
            <div>
              <button type="button" disabled={mutating} onClick={() => void enqueueDueWork()}>
                {mutating ? "Enqueueing…" : "Enqueue due work"}
              </button>
            </div>
          </article>
        </>
      ) : null}
    </section>
  );
}

