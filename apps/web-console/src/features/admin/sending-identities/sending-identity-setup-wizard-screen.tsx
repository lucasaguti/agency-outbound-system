"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asBoolean, asObject, asString } from "@/features/admin/shared/value-utils";
import { describeDataAge } from "@/lib/observability/data-age";
import { createSendingIdentitiesApi } from "./api/create-sending-identities-api";
import { SendingIdentityForm } from "./shared/sending-identity-form";

import { useApi } from "@/providers/api-provider";

type StepKey = "basics" | "dns" | "verify" | "warmup" | "activate";

const STEPS: Array<{ key: StepKey; label: string }> = [
  { key: "basics", label: "1. Identity basics" },
  { key: "dns", label: "2. DNS records & instructions" },
  { key: "verify", label: "3. Verification" },
  { key: "warmup", label: "4. Warmup & policy" },
  { key: "activate", label: "5. Activation gate" }
];

function toRecordRows(value: unknown): Array<Record<string, unknown>> {
  const root = asObject(value);
  return asArray(root.records);
}

function toRunRows(value: unknown): Array<Record<string, unknown>> {
  const root = asObject(value);
  return asArray(root.runs);
}

function toSummary(value: unknown): {
  dnsState: string;
  aggregate: {
    spfReady: boolean;
    dkimReady: boolean;
    dmarcReady: boolean;
    activationGateMet: boolean;
  };
  reasonCodes: string[];
  remediationHints: string[];
  lastCheckedAt: string | null;
} {
  const row = asObject(value);
  const aggregate = asObject(row.aggregate);
  return {
    dnsState: asString(row.dnsState, "unknown"),
    aggregate: {
      spfReady: asBoolean(aggregate.spfReady, false),
      dkimReady: asBoolean(aggregate.dkimReady, false),
      dmarcReady: asBoolean(aggregate.dmarcReady, false),
      activationGateMet: asBoolean(aggregate.activationGateMet, false)
    },
    reasonCodes: asArray(row.reasonCodes).map((entry) => asString(entry, "")).filter(Boolean),
    remediationHints: asArray(row.remediationHints).map((entry) => asString(entry, "")).filter(Boolean),
    lastCheckedAt: typeof row.lastCheckedAt === "string" ? row.lastCheckedAt : null
  };
}

function toProviderSummary(value: unknown): {
  providerType: string;
  providerAuthStatus: string;
  providerReady: boolean;
  providerExternalId: string | null;
  providerReasonCodes: string[];
  expectedDnsRecords: Array<{ host: string; recordType: string; expectedValue: string }>;
  dnsDrift: Array<{ host: string; recordType: string; expectedValue: string; actualValue: string | null }>;
} {
  const root = asObject(value);
  const provider = asObject(root.provider);
  const latestSnapshot = asObject(root.latestSnapshot);
  const payloadEvidence = asObject(latestSnapshot.payloadEvidence);
  const dnsDrift = asObject(payloadEvidence.dnsDrift);
  return {
    providerType: asString(provider.providerType, "NONE"),
    providerAuthStatus: asString(provider.providerAuthStatus, "UNCONFIGURED"),
    providerReady: asBoolean(provider.providerReady, false),
    providerExternalId: asString(provider.providerExternalId, "") || null,
    providerReasonCodes: asArray(provider.providerReasonCodes).map((entry) => asString(entry, "")).filter(Boolean),
    expectedDnsRecords: asArray(payloadEvidence.expectedDnsRecords)
      .map((entry) => asObject(entry))
      .map((entry) => ({
        host: asString(entry.host, ""),
        recordType: asString(entry.recordType, ""),
        expectedValue: asString(entry.expectedValue, "")
      }))
      .filter((entry) => entry.host && entry.expectedValue),
    dnsDrift: asArray(dnsDrift.missingOrMismatch)
      .map((entry) => asObject(entry))
      .map((entry) => ({
        host: asString(entry.host, ""),
        recordType: asString(entry.recordType, ""),
        expectedValue: asString(entry.expectedValue, ""),
        actualValue: asString(entry.actualValue, "") || null
      }))
      .filter((entry) => entry.host)
  };
}

export function SendingIdentitySetupWizardScreen({ identityId }: { identityId: string }) {
  const api = useApi();
  const identitiesApi = useMemo(() => createSendingIdentitiesApi(api), [api]);

  const [step, setStep] = useState<StepKey>("basics");
  const [identity, setIdentity] = useState<Record<string, unknown> | null>(null);
  const [records, setRecords] = useState<Array<Record<string, unknown>>>([]);
  const [runs, setRuns] = useState<Array<Record<string, unknown>>>([]);
  const [summary, setSummary] = useState<ReturnType<typeof toSummary> | null>(null);
  const [provisioningSession, setProvisioningSession] = useState<Record<string, unknown> | null>(null);
  const [providerSummary, setProviderSummary] = useState<ReturnType<typeof toProviderSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [breakGlassReason, setBreakGlassReason] = useState("");
  const [manualLinkExternalId, setManualLinkExternalId] = useState("");

  const expectedIntervalMs = 60_000;
  const dataAge = describeDataAge({ timestamp: summary?.lastCheckedAt, expectedIntervalMs });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [identityRow, recordsRow, runsRow, summaryRow, provisioningRow, providerRow] = await Promise.all([
        identitiesApi.getIdentity(identityId),
        identitiesApi.getDnsRecords(identityId),
        identitiesApi.getDnsCheckRuns(identityId),
        identitiesApi.getDnsSummary(identityId),
        identitiesApi.getDnsProvisioningSession(identityId),
        identitiesApi.getProviderSummary(identityId)
      ]);

      setIdentity(asObject(identityRow));
      setRecords(toRecordRows(recordsRow));
      setRuns(toRunRows(runsRow));
      setSummary(toSummary(summaryRow));
      setProvisioningSession(provisioningRow ? asObject(provisioningRow) : null);
      setProviderSummary(toProviderSummary(providerRow));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load wizard state");
    } finally {
      setLoading(false);
    }
  }, [identitiesApi, identityId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (step !== "verify") return;
    const timer = window.setInterval(() => {
      void load();
    }, expectedIntervalMs);
    return () => {
      window.clearInterval(timer);
    };
  }, [load, step]);

  async function runAction(action: () => Promise<unknown>, successMessage: string) {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(successMessage);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setSubmitting(false);
    }
  }

  const currentStepIndex = STEPS.findIndex((entry) => entry.key === step);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "grid", gap: 6 }}>
        <h1 style={{ margin: 0 }}>Sending identity setup wizard</h1>
        <small style={{ color: "#4b5563" }}>
          identityId: {identityId} · DNS verification uses record-backed readiness and explicit activation blockers.
        </small>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href={`/admin/sending-identities/${encodeURIComponent(identityId)}`}>Back to detail</Link>
          <Link href="/admin/sending-identities">Back to list</Link>
          <Link href="/admin/system#runtime-timeline">Open provider timeline diagnostics</Link>
          <Link href="/admin/system">Open system health diagnostics</Link>
        </div>
      </header>

      <nav aria-label="wizard-steps" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {STEPS.map((entry, index) => {
          const active = entry.key === step;
          const complete = index < currentStepIndex;
          return (
            <button
              key={entry.key}
              type="button"
              onClick={() => setStep(entry.key)}
              style={{
                borderRadius: 999,
                border: "1px solid #d1d5db",
                background: active ? "#111827" : complete ? "#ecfdf5" : "#ffffff",
                color: active ? "#ffffff" : "#111827",
                padding: "6px 10px",
                cursor: "pointer"
              }}
            >
              {entry.label}
            </button>
          );
        })}
      </nav>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading setup wizard…</p> : null}

      {!loading && identity && step === "basics" ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#fff" }}>
          <h2 style={{ marginTop: 0 }}>Identity basics</h2>
          <p style={{ marginTop: 0, color: "#4b5563" }}>
            Confirm identity ownership fields before DNS generation and verification.
          </p>
          <SendingIdentityForm
            mode="edit"
            initial={identity}
            submitting={submitting}
            onSubmit={async (payload) => {
              await runAction(() => identitiesApi.updateIdentity(identityId, payload), "Identity basics updated.");
            }}
          />
        </article>
      ) : null}

      {!loading && step === "dns" ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#fff", display: "grid", gap: 10 }}>
          <h2 style={{ marginTop: 0 }}>DNS record generation</h2>
          <p style={{ marginTop: 0, color: "#4b5563" }}>
            Generate/manual instructions and copy expected SPF, DKIM, DMARC, and return-path values into your DNS provider.
          </p>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void runAction(() => identitiesApi.provisionDns(identityId), "DNS provisioning requested.")}
            >
              {submitting ? "Working…" : "Generate / Provision DNS"}
            </button>
            <button type="button" disabled={submitting} onClick={() => void load()}>
              Refresh records
            </button>
          </div>

          {provisioningSession ? (
            <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
              <strong>Provisioning session</strong>
              <p style={{ margin: "6px 0" }}>providerMode: {asString(provisioningSession.providerMode, "UNKNOWN")}</p>
              <p style={{ margin: "6px 0" }}>status: {asString(provisioningSession.status, "UNKNOWN")}</p>
            </section>
          ) : null}

          <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 8 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left", padding: 8 }}>Purpose</th>
                  <th style={{ textAlign: "left", padding: 8 }}>Type</th>
                  <th style={{ textAlign: "left", padding: 8 }}>Host</th>
                  <th style={{ textAlign: "left", padding: 8 }}>Expected value</th>
                  <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record, index) => (
                  <tr key={`${asString(record.id, `record-${index}`)}-${index}`} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{asString(record.purpose, "n/a")}</td>
                    <td style={{ padding: 8 }}>{asString(record.recordType, "n/a")}</td>
                    <td style={{ padding: 8 }}>{asString(record.host, "n/a")}</td>
                    <td style={{ padding: 8, fontFamily: "monospace", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                      {asString(record.expectedValue, "")}
                    </td>
                    <td style={{ padding: 8 }}>{asString(record.status, "n/a")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      ) : null}

      {!loading && step === "verify" ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#fff", display: "grid", gap: 10 }}>
          <h2 style={{ marginTop: 0 }}>Verification</h2>
          <p style={{ marginTop: 0, color: "#4b5563" }}>
            Auto-refresh runs every {Math.round(expectedIntervalMs / 1000)} seconds while this step is open. Use manual recheck as needed.
          </p>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, display: "grid", gap: 8 }}>
            <strong>SendGrid provider setup</strong>
            <p style={{ margin: 0, color: "#4b5563" }}>
              DNS readiness and provider readiness are separate. providerAuthStatus: <strong>{providerSummary?.providerAuthStatus ?? "UNCONFIGURED"}</strong>
              {providerSummary?.providerExternalId ? ` · externalId: ${providerSummary.providerExternalId}` : " · externalId: not linked"}
            </p>

            {!providerSummary?.providerReady ? (
              <p style={{ margin: 0, color: "#92400e" }}>
                DNS records may verify internally, but SendGrid has not confirmed authenticated-domain readiness yet.
              </p>
            ) : (
              <p style={{ margin: 0, color: "#166534" }}>SendGrid authenticated domain is verified and ready.</p>
            )}

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void runAction(() => identitiesApi.provisionProviderSendgrid(identityId), "SendGrid provider provisioning requested.")}
              >
                {submitting ? "Working…" : "Provision in SendGrid"}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void runAction(() => identitiesApi.syncProviderSendgrid(identityId), "SendGrid provider sync requested.")}
              >
                {submitting ? "Working…" : "Sync provider status"}
              </button>
            </div>

            <div style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 8, display: "grid", gap: 6 }}>
              <strong>Manual link existing authenticated domain</strong>
              <label style={{ display: "grid", gap: 6 }}>
                SendGrid external id
                <input
                  value={manualLinkExternalId}
                  onChange={(event) => setManualLinkExternalId(event.target.value)}
                  placeholder="e.g. 1234567"
                  disabled={submitting}
                />
              </label>
              <div>
                <button
                  type="button"
                  disabled={submitting || !manualLinkExternalId.trim()}
                  onClick={() =>
                    void runAction(
                      () => identitiesApi.linkExistingProviderSendgrid(identityId, { providerExternalId: manualLinkExternalId.trim() }),
                      "Existing SendGrid authenticated domain linked and synced."
                    )
                  }
                >
                  {submitting ? "Working…" : "Link existing and sync"}
                </button>
              </div>
            </div>

            {providerSummary?.providerReasonCodes?.length ? (
              <ul style={{ margin: 0 }}>
                {providerSummary.providerReasonCodes.map((code) => (
                  <li key={code}>{code}</li>
                ))}
              </ul>
            ) : null}

            {providerSummary?.expectedDnsRecords?.length ? (
              <details>
                <summary>Provider-issued DNS expectations</summary>
                <ul style={{ marginTop: 8 }}>
                  {providerSummary.expectedDnsRecords.map((row, index) => (
                    <li key={`${row.host}-${row.recordType}-${index}`}>
                      {row.recordType} {row.host} → <code>{row.expectedValue}</code>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}

            {providerSummary?.dnsDrift?.length ? (
              <details>
                <summary>Provider-vs-internal DNS drift</summary>
                <ul style={{ marginTop: 8 }}>
                  {providerSummary.dnsDrift.map((row, index) => (
                    <li key={`${row.host}-${row.recordType}-${index}`}>
                      {row.recordType} {row.host}: provider=<code>{row.expectedValue}</code>, internal=<code>{row.actualValue ?? "missing"}</code>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </section>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void runAction(() => identitiesApi.verifyDns(identityId), "DNS verification requested.")}
            >
              {submitting ? "Working…" : "Manual recheck"}
            </button>
            <button type="button" disabled={submitting} onClick={() => void load()}>
              Refresh now
            </button>
            <small style={{ color: "#4b5563" }}>
              last checked: {summary?.lastCheckedAt ?? "unknown"} · age: {dataAge.ageLabel} ({dataAge.state})
            </small>
          </div>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
            <p style={{ margin: "4px 0" }}>dnsState: {summary?.dnsState ?? "unknown"}</p>
            <p style={{ margin: "4px 0" }}>
              SPF: {String(Boolean(summary?.aggregate.spfReady))} · DKIM: {String(Boolean(summary?.aggregate.dkimReady))} · DMARC:{" "}
              {String(Boolean(summary?.aggregate.dmarcReady))}
            </p>
            {summary?.reasonCodes?.length ? (
              <ul style={{ marginTop: 8 }}>
                {summary.reasonCodes.map((code) => (
                  <li key={code}>{code}</li>
                ))}
              </ul>
            ) : null}
          </section>

          <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 8 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1000 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left", padding: 8 }}>Checked at</th>
                  <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                  <th style={{ textAlign: "left", padding: 8 }}>Initiated by</th>
                  <th style={{ textAlign: "left", padding: 8 }}>Reason codes</th>
                </tr>
              </thead>
              <tbody>
                {runs.slice(0, 10).map((run, index) => (
                  <tr key={`${asString(run.id, `run-${index}`)}-${index}`} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{asString(run.startedAt, "unknown")}</td>
                    <td style={{ padding: 8 }}>{asString(run.status, "unknown")}</td>
                    <td style={{ padding: 8 }}>{asString(run.initiatedBy, "unknown")}</td>
                    <td style={{ padding: 8 }}>{asArray(run.reasonCodes).map((entry) => asString(entry, "")).filter(Boolean).join(", ") || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      ) : null}

      {!loading && identity && step === "warmup" ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#fff" }}>
          <h2 style={{ marginTop: 0 }}>Warmup and policy</h2>
          <p style={{ marginTop: 0, color: "#4b5563" }}>
            Tune warmup state, safe send cap, complaint threshold, and bounce threshold before activation.
          </p>
          <SendingIdentityForm
            mode="edit"
            initial={identity}
            submitting={submitting}
            onSubmit={async (payload) => {
              await runAction(() => identitiesApi.updateIdentity(identityId, payload), "Warmup and policy updated.");
            }}
          />
        </article>
      ) : null}

      {!loading && step === "activate" ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#fff", display: "grid", gap: 10 }}>
          <h2 style={{ marginTop: 0 }}>Activation gate</h2>
          <p style={{ marginTop: 0 }}>
            activationGateMet: <strong>{String(Boolean(summary?.aggregate.activationGateMet))}</strong>
          </p>

          {!summary?.aggregate.activationGateMet ? (
            <section style={{ border: "1px solid #fca5a5", background: "#fef2f2", borderRadius: 8, padding: 10 }}>
              <p style={{ marginTop: 0 }}>
                Activation is blocked by default until DNS readiness is met. Break-glass override requires explicit reason capture.
              </p>
              {summary?.reasonCodes?.length ? (
                <ul>
                  {summary.reasonCodes.map((code) => (
                    <li key={code}>{code}</li>
                  ))}
                </ul>
              ) : null}
              {summary?.remediationHints?.length ? (
                <ul>
                  {summary.remediationHints.map((hint, index) => (
                    <li key={`${hint}-${index}`}>{hint}</li>
                  ))}
                </ul>
              ) : null}
              <label style={{ display: "grid", gap: 6 }}>
                Break-glass reason (required)
                <textarea
                  value={breakGlassReason}
                  onChange={(e) => setBreakGlassReason(e.target.value)}
                  rows={3}
                  placeholder="Explain why activation must proceed despite DNS blockers"
                  disabled={submitting}
                />
              </label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                <Link href="/admin/system#runtime-timeline">View timeline evidence</Link>
                <Link href="/admin/system">View system health</Link>
              </div>
            </section>
          ) : null}

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                void runAction(async () => {
                  if (!summary?.aggregate.activationGateMet) {
                    if (!breakGlassReason.trim()) {
                      throw new Error("Break-glass reason is required when activation gate is blocked.");
                    }
                    const confirmProceed = window.confirm(
                      `Activation gate is blocked.\n\nBreak-glass reason: ${breakGlassReason.trim()}\n\nProceed with override?`
                    );
                    if (!confirmProceed) {
                      throw new Error("Break-glass activation cancelled.");
                    }
                    await identitiesApi.activate(identityId, { breakGlassReason: breakGlassReason.trim() });
                    return;
                  }
                  await identitiesApi.activate(identityId);
                }, !summary?.aggregate.activationGateMet ? "Activated with break-glass override." : "Identity activated.")
              }
            >
              {submitting ? "Working…" : !summary?.aggregate.activationGateMet ? "Activate (break-glass)" : "Activate"}
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void runAction(() => identitiesApi.pause(identityId), "Identity paused.")}
            >
              {submitting ? "Working…" : "Pause"}
            </button>
          </div>
        </article>
      ) : null}
    </section>
  );
}

