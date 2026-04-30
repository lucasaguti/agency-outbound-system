"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asBoolean, asObject, asString } from "@/features/admin/shared/value-utils";
import { createSendingIdentitiesApi } from "@/features/admin/sending-identities/api/create-sending-identities-api";
import { useApi } from "@/providers/api-provider";

function asSummary(value: unknown): {
  aggregate: { activationGateMet: boolean };
  dnsState: string;
  reasonCodes: string[];
  remediationHints: string[];
  lastCheckedAt: string | null;
} {
  const row = asObject(value);
  const aggregate = asObject(row.aggregate);
  return {
    aggregate: {
      activationGateMet: asBoolean(aggregate.activationGateMet, false)
    },
    dnsState: asString(row.dnsState, "unknown"),
    reasonCodes: asArray(row.reasonCodes).map((entry) => asString(entry, "")).filter(Boolean),
    remediationHints: asArray(row.remediationHints).map((entry) => asString(entry, "")).filter(Boolean),
    lastCheckedAt: typeof row.lastCheckedAt === "string" ? row.lastCheckedAt : null
  };
}

function asProviderSummary(value: unknown): {
  providerType: string;
  providerAuthStatus: string;
  providerReady: boolean;
  providerExternalId: string | null;
  providerReasonCodes: string[];
  expectedDnsRecords: Array<{ host: string; recordType: string; expectedValue: string }>;
  dnsDrift: Array<{ host: string; recordType: string; expectedValue: string; actualValue: string | null; matched: boolean }>;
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
        actualValue: asString(entry.actualValue, "") || null,
        matched: asBoolean(entry.matched, false)
      }))
      .filter((entry) => entry.host)
  };
}

function providerStatusTone(status: string): { bg: string; fg: string } {
  if (status === "VERIFIED") return { bg: "#dcfce7", fg: "#166534" };
  if (status === "PENDING") return { bg: "#fef9c3", fg: "#854d0e" };
  if (status === "FAILED") return { bg: "#fee2e2", fg: "#991b1b" };
  return { bg: "#e5e7eb", fg: "#374151" };
}

export function SendingIdentityDetailScreen({ identityId }: { identityId: string }) {
  const api = useApi();
  const identitiesApi = useMemo(() => createSendingIdentitiesApi(api), [api]);

  const [identity, setIdentity] = useState<Record<string, unknown> | null>(null);
  const [summary, setSummary] = useState<ReturnType<typeof asSummary> | null>(null);
  const [providerSummary, setProviderSummary] = useState<ReturnType<typeof asProviderSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [manualLinkExternalId, setManualLinkExternalId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [identityRow, summaryRow, providerRow] = await Promise.all([
        identitiesApi.getIdentity(identityId),
        identitiesApi.getDnsSummary(identityId),
        identitiesApi.getProviderSummary(identityId)
      ]);
      setIdentity(asObject(identityRow));
      setSummary(asSummary(summaryRow));
      setProviderSummary(asProviderSummary(providerRow));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sending identity detail");
    } finally {
      setLoading(false);
    }
  }, [identitiesApi, identityId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function activateWithGate() {
    if (mutating) return;
    setMutating(true);
    setError(null);
    setNotice(null);

    try {
      const latestSummary = asSummary(await identitiesApi.getDnsSummary(identityId));
      if (!latestSummary.aggregate.activationGateMet) {
        const blockers = latestSummary.reasonCodes.join(", ") || "SPF/DKIM/DMARC readiness incomplete";
        const proceed = window.confirm(
          `Activation is blocked by DNS readiness gate.\n\nBlockers: ${blockers}\n\nChoose OK to continue with break-glass override, or Cancel to return to setup.`
        );
        if (!proceed) {
          setError("Activation blocked by DNS gate. Complete setup wizard verification before activating.");
          return;
        }

        const overrideReason = window.prompt(
          "Break-glass override reason is required for auditability. Enter a concise reason:"
        );
        if (!overrideReason || !overrideReason.trim()) {
          setError("Break-glass override cancelled: reason is required.");
          return;
        }

        await identitiesApi.activate(identityId, { breakGlassReason: overrideReason.trim() });
        setNotice(`Activated with break-glass override. Reason captured: ${overrideReason.trim()}`);
      } else {
        await identitiesApi.activate(identityId);
        setNotice("Identity activated.");
      }

      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Activation failed");
    } finally {
      setMutating(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <div>
          <h1 style={{ margin: 0 }}>Sending identity detail</h1>
          <small style={{ color: "#4b5563" }}>identityId: {identityId}</small>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Link href="/admin/sending-identities">Back to list</Link>
          <Link href={`/admin/sending-identities/${encodeURIComponent(identityId)}/edit`}>Edit</Link>
          <Link href={`/admin/sending-identities/${encodeURIComponent(identityId)}/setup`}>Open setup wizard</Link>
          <Link href="/admin/system#runtime-timeline">Provider timeline diagnostics</Link>
          <Link href="/admin/system">System health diagnostics</Link>
        </div>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading sending identity detail…</p> : null}

      {!loading && identity ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#fff", padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Identity</h2>
            <p style={{ margin: "6px 0" }}>
              <strong>From:</strong> {asString(identity.fromName, "n/a")} &lt;{asString(identity.fromEmail, "n/a")}&gt;
            </p>
            <p style={{ margin: "6px 0" }}>
              <strong>Domain:</strong> {asString(identity.domainName, "n/a")} ({asString(identity.domainType, "n/a")})
            </p>
            <p style={{ margin: "6px 0" }}>
              <strong>Status:</strong> {asString(identity.status, "n/a")}
            </p>
          </article>

          {summary ? (
            <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#fff", padding: 12 }}>
              <h2 style={{ marginTop: 0 }}>Activation gate</h2>
              <p style={{ margin: "6px 0" }}>
                dnsState: <strong>{summary.dnsState}</strong> · activationGateMet:{" "}
                <strong>{String(summary.aggregate.activationGateMet)}</strong>
              </p>
              <p style={{ margin: "6px 0" }}>
                lastCheckedAt: {summary.lastCheckedAt ?? "unknown"}
              </p>
              {summary.reasonCodes.length > 0 ? (
                <ul style={{ marginTop: 8, marginBottom: 8 }}>
                  {summary.reasonCodes.map((code) => (
                    <li key={code}>{code}</li>
                  ))}
                </ul>
              ) : null}
              {summary.remediationHints.length > 0 ? (
                <ul style={{ marginTop: 8 }}>
                  {summary.remediationHints.map((hint, index) => (
                    <li key={`${hint}-${index}`}>{hint}</li>
                  ))}
                </ul>
              ) : null}

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                <Link href="/admin/system#runtime-timeline">View timeline evidence</Link>
                <Link href="/admin/system">View system health</Link>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                <button type="button" onClick={() => void activateWithGate()} disabled={mutating}>
                  {mutating ? "Working…" : "Activate"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void (async () => {
                      setMutating(true);
                      setError(null);
                      setNotice(null);
                      try {
                        await identitiesApi.pause(identityId);
                        setNotice("Identity paused.");
                        await load();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Pause failed");
                      } finally {
                        setMutating(false);
                      }
                    })()
                  }
                  disabled={mutating}
                >
                  {mutating ? "Working…" : "Pause"}
                </button>
              </div>

              {identity && asBoolean(identity.providerType === "SENDGRID", false) && !asBoolean(identity.providerReady, false) ? (
                <section style={{ marginTop: 8, border: "1px solid #fca5a5", background: "#fef2f2", borderRadius: 8, padding: 10 }}>
                  <strong>Provider readiness warning</strong>
                  <p style={{ margin: "6px 0" }}>
                    This SendGrid identity is not provider-verified. Automated outbound and manual replies are blocked until provider status is VERIFIED.
                  </p>
                </section>
              ) : null}
            </article>
          ) : null}

          {providerSummary ? (
            <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#fff", padding: 12, display: "grid", gap: 10 }}>
              <h2 style={{ marginTop: 0 }}>SendGrid provider readiness</h2>
              <p style={{ margin: 0, color: "#4b5563" }}>
                DNS readiness and provider readiness are distinct. DNS can be internally verified while SendGrid remains pending.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <span
                  style={{
                    borderRadius: 999,
                    padding: "4px 10px",
                    background: providerStatusTone(providerSummary.providerAuthStatus).bg,
                    color: providerStatusTone(providerSummary.providerAuthStatus).fg,
                    fontWeight: 600
                  }}
                >
                  {providerSummary.providerAuthStatus}
                </span>
                <small style={{ color: "#4b5563" }}>
                  providerType: {providerSummary.providerType} · externalId: {providerSummary.providerExternalId ?? "not linked"}
                </small>
              </div>

              {!providerSummary.providerReady ? (
                <p style={{ margin: 0, color: "#92400e" }}>
                  DNS records may verify internally, but SendGrid has not confirmed authenticated-domain readiness yet.
                </p>
              ) : (
                <p style={{ margin: 0, color: "#166534" }}>SendGrid authenticated domain is verified and ready.</p>
              )}

              {providerSummary.providerReasonCodes.length > 0 ? (
                <ul style={{ margin: 0 }}>
                  {providerSummary.providerReasonCodes.map((code) => (
                    <li key={code}>{code}</li>
                  ))}
                </ul>
              ) : null}

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  disabled={mutating}
                  onClick={() =>
                    void (async () => {
                      setMutating(true);
                      setError(null);
                      setNotice(null);
                      try {
                        await identitiesApi.provisionProviderSendgrid(identityId);
                        setNotice("SendGrid provider provisioning requested.");
                        await load();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Provider provision failed");
                      } finally {
                        setMutating(false);
                      }
                    })()
                  }
                >
                  {mutating ? "Working…" : "Provision in SendGrid"}
                </button>
                <button
                  type="button"
                  disabled={mutating}
                  onClick={() =>
                    void (async () => {
                      setMutating(true);
                      setError(null);
                      setNotice(null);
                      try {
                        await identitiesApi.syncProviderSendgrid(identityId);
                        setNotice("SendGrid provider sync requested.");
                        await load();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Provider sync failed");
                      } finally {
                        setMutating(false);
                      }
                    })()
                  }
                >
                  {mutating ? "Working…" : "Sync provider status"}
                </button>
              </div>

              <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, display: "grid", gap: 8 }}>
                <strong>Manual link existing authenticated domain</strong>
                <label style={{ display: "grid", gap: 6 }}>
                  SendGrid authenticated-domain external id
                  <input
                    value={manualLinkExternalId}
                    onChange={(event) => setManualLinkExternalId(event.target.value)}
                    placeholder="e.g. 1234567"
                    disabled={mutating}
                  />
                </label>
                <div>
                  <button
                    type="button"
                    disabled={mutating || !manualLinkExternalId.trim()}
                    onClick={() =>
                      void (async () => {
                        setMutating(true);
                        setError(null);
                        setNotice(null);
                        try {
                          await identitiesApi.linkExistingProviderSendgrid(identityId, { providerExternalId: manualLinkExternalId.trim() });
                          setNotice("Existing SendGrid authenticated domain linked and synced.");
                          await load();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Manual link failed");
                        } finally {
                          setMutating(false);
                        }
                      })()
                    }
                  >
                    {mutating ? "Working…" : "Link existing and sync"}
                  </button>
                </div>
              </section>

              {providerSummary.expectedDnsRecords.length > 0 ? (
                <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
                  <strong>Provider-issued DNS expectations</strong>
                  <ul style={{ marginTop: 8 }}>
                    {providerSummary.expectedDnsRecords.map((row, index) => (
                      <li key={`${row.host}-${row.recordType}-${index}`}>
                        {row.recordType} {row.host} → <code>{row.expectedValue}</code>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {providerSummary.dnsDrift.length > 0 ? (
                <section style={{ border: "1px solid #fca5a5", borderRadius: 8, padding: 10, background: "#fef2f2" }}>
                  <strong>Provider-vs-internal DNS drift</strong>
                  <ul style={{ marginTop: 8 }}>
                    {providerSummary.dnsDrift.map((row, index) => (
                      <li key={`${row.host}-${row.recordType}-${index}`}>
                        {row.recordType} {row.host}: provider=<code>{row.expectedValue}</code>, internal=<code>{row.actualValue ?? "missing"}</code>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link href="/admin/system#runtime-timeline">Provider timeline diagnostics</Link>
                <Link href="/admin/system">System health diagnostics</Link>
              </div>
            </article>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

