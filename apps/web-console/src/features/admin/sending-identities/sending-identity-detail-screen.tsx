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

export function SendingIdentityDetailScreen({ identityId }: { identityId: string }) {
  const api = useApi();
  const identitiesApi = useMemo(() => createSendingIdentitiesApi(api), [api]);

  const [identity, setIdentity] = useState<Record<string, unknown> | null>(null);
  const [summary, setSummary] = useState<ReturnType<typeof asSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [identityRow, summaryRow] = await Promise.all([
        identitiesApi.getIdentity(identityId),
        identitiesApi.getDnsSummary(identityId)
      ]);
      setIdentity(asObject(identityRow));
      setSummary(asSummary(summaryRow));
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

        await identitiesApi.activate(identityId);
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
          <Link href="/admin/system#runtime-timeline">Timeline diagnostics</Link>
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
            </article>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

