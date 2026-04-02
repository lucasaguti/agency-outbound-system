"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createSequenceEnrollmentsApi } from "./api/sequence-enrollments-api";

type SequenceEnrollmentRow = Record<string, unknown>;

function readSearchParam(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

export function SequenceEnrollmentsListScreen({
  basePath,
  searchParams
}: {
  basePath: string;
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const api = useApi();
  const sequenceEnrollmentsApi = useMemo(() => createSequenceEnrollmentsApi(api), [api]);

  const [rows, setRows] = useState<SequenceEnrollmentRow[]>([]);
  const [campaignId, setCampaignId] = useState(() => readSearchParam(searchParams?.campaignId));
  const [contactId, setContactId] = useState(() => readSearchParam(searchParams?.contactId));
  const [status, setStatus] = useState(() => readSearchParam(searchParams?.status));
  const [enrollCampaignId, setEnrollCampaignId] = useState(() => readSearchParam(searchParams?.campaignId));
  const [enrollContactId, setEnrollContactId] = useState(() => readSearchParam(searchParams?.contactId));
  const [enrollSendingIdentityId, setEnrollSendingIdentityId] = useState("");
  const [enrollAllowedSendDays, setEnrollAllowedSendDays] = useState("");
  const [enrollSendWindowStart, setEnrollSendWindowStart] = useState("");
  const [enrollSendWindowEnd, setEnrollSendWindowEnd] = useState("");
  const [enrollRecipientTimezone, setEnrollRecipientTimezone] = useState("");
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
      const listed = await sequenceEnrollmentsApi.list({
        campaignId: campaignId || undefined,
        contactId: contactId || undefined,
        status: status || undefined
      });
      setRows(listed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sequence enrollments");
    } finally {
      setLoading(false);
    }
  }, [campaignId, contactId, sequenceEnrollmentsApi, status]);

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
        reason: "admin_sequence_enrollments_surface_manual_enqueue"
      });
      setNotice("Due-work enqueue requested.");
      setGuidance("Worker queue request accepted. Use job/evidence references to follow downstream processing.");
      setEvidence(getMutationEvidence(result));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to enqueue due work");
      setGuidance("Retry when runtime services are healthy.");
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setMutating(false);
    }
  }

  async function enrollContact() {
    if (mutating) return;
    if (!enrollCampaignId || !enrollContactId || !enrollSendingIdentityId) {
      setError("Campaign ID, Contact ID, and Sending identity ID are required to enroll.");
      return;
    }

    setMutating(true);
    setError(null);
    setNotice(null);
    setGuidance(null);
    setEvidence(null);
    try {
      const result = await sequenceEnrollmentsApi.enroll({
        campaignId: enrollCampaignId,
        contactId: enrollContactId,
        sendingIdentityId: enrollSendingIdentityId,
        allowedSendDays: enrollAllowedSendDays
          .split(",")
          .map((v) => v.trim().toUpperCase())
          .filter(Boolean),
        sendWindowLocalStart: enrollSendWindowStart || undefined,
        sendWindowLocalEnd: enrollSendWindowEnd || undefined,
        recipientTimezone: enrollRecipientTimezone || undefined
      });
      setNotice("Sequence enrollment requested.");
      setGuidance("If eligible, enrollment is queued and next-send scheduling is computed using temporal overrides.");
      setEvidence(getMutationEvidence(result));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to enroll contact into sequence");
      setGuidance("Check campaign status, contact eligibility, suppression state, and sending identity readiness.");
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setMutating(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>Sequence enrollments</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>
            Operational view of enrollment state, due timing, and temporal override context.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button type="button" onClick={() => void enqueueDueWork()} disabled={mutating}>
            {mutating ? "Enqueueing…" : "Enqueue due work"}
          </button>
          <button type="button" onClick={() => void load()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>
          Campaign ID
          <br />
          <input value={campaignId} onChange={(e) => setCampaignId(e.target.value)} />
        </label>
        <label>
          Contact ID
          <br />
          <input value={contactId} onChange={(e) => setContactId(e.target.value)} />
        </label>
        <label>
          Status
          <br />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            <option value="QUEUED">QUEUED</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="PAUSED">PAUSED</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="STOPPED_ON_REPLY">STOPPED_ON_REPLY</option>
            <option value="STOPPED_ON_BOUNCE">STOPPED_ON_BOUNCE</option>
            <option value="STOPPED_ON_SUPPRESSION">STOPPED_ON_SUPPRESSION</option>
            <option value="FAILED">FAILED</option>
          </select>
        </label>
      </div>

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Manual enrollment operation</h2>
        <small>Operational helper for targeted enrollment and temporal override diagnostics.</small>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(220px,1fr))", gap: 8 }}>
          <label>
            Campaign ID
            <input value={enrollCampaignId} onChange={(e) => setEnrollCampaignId(e.target.value)} />
          </label>
          <label>
            Contact ID
            <input value={enrollContactId} onChange={(e) => setEnrollContactId(e.target.value)} />
          </label>
          <label>
            Sending identity ID
            <input value={enrollSendingIdentityId} onChange={(e) => setEnrollSendingIdentityId(e.target.value)} />
          </label>
          <label>
            Allowed send days (CSV)
            <input
              value={enrollAllowedSendDays}
              onChange={(e) => setEnrollAllowedSendDays(e.target.value)}
              placeholder="TUESDAY,WEDNESDAY,THURSDAY"
            />
          </label>
          <label>
            Send window start (HH:MM)
            <input value={enrollSendWindowStart} onChange={(e) => setEnrollSendWindowStart(e.target.value)} placeholder="09:00" />
          </label>
          <label>
            Send window end (HH:MM)
            <input value={enrollSendWindowEnd} onChange={(e) => setEnrollSendWindowEnd(e.target.value)} placeholder="17:00" />
          </label>
          <label>
            Recipient timezone
            <input value={enrollRecipientTimezone} onChange={(e) => setEnrollRecipientTimezone(e.target.value)} placeholder="America/New_York" />
          </label>
        </div>
        <div>
          <button type="button" onClick={() => void enrollContact()} disabled={mutating}>
            {mutating ? "Submitting…" : "Enroll contact"}
          </button>
        </div>
      </article>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} guidance={guidance} evidence={evidence} />
      {loading ? <p>Loading sequence enrollments…</p> : null}
      {!loading && rows.length === 0 ? <p>No sequence enrollments found for current filters.</p> : null}

      {!loading && rows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1200 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Enrollment</th>
                <th style={{ textAlign: "left", padding: 8 }}>Campaign / Contact</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Due state</th>
                <th style={{ textAlign: "left", padding: 8 }}>Temporal overrides</th>
                <th style={{ textAlign: "left", padding: 8 }}>Updated</th>
                <th style={{ textAlign: "left", padding: 8 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const id = asString(row.id, `enrollment-${index}`);
                const campaign = (row.campaign ?? {}) as Record<string, unknown>;
                const contact = (row.contact ?? {}) as Record<string, unknown>;
                const dueState = asString(row.nextSendAt, "n/a");
                const temporal = `${asString(row.recipientTimezone, "n/a")} · ${asString(row.sendWindowLocalStart, "--:--")}-${asString(row.sendWindowLocalEnd, "--:--")}`;
                return (
                  <tr key={id} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{id}</td>
                    <td style={{ padding: 8 }}>
                      <div>{asString(campaign.campaignName, asString(row.campaignId, "n/a"))}</div>
                      <div>{asString(contact.email, asString(row.contactId, "n/a"))}</div>
                    </td>
                    <td style={{ padding: 8 }}>{asString(row.status, "n/a")}</td>
                    <td style={{ padding: 8 }}>
                      <div>nextSendAt: {dueState}</div>
                      <div>
                        current/max: {String(row.currentStepNumber ?? 0)}/{String(row.maxSteps ?? "?")}
                      </div>
                    </td>
                    <td style={{ padding: 8 }}>{temporal}</td>
                    <td style={{ padding: 8 }}>{asString(row.updatedAt, "n/a")}</td>
                    <td style={{ padding: 8 }}>
                      <Link href={`${basePath}/${encodeURIComponent(id)}`}>View</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

