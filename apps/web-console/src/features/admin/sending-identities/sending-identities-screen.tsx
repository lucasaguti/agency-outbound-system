"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createSendingIdentitiesApi } from "@/features/admin/sending-identities/api/sending-identities-api";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";

type SendingIdentityRecord = Record<string, unknown>;

export function SendingIdentitiesScreen() {
  const api = useApi();
  const identitiesApi = useMemo(() => createSendingIdentitiesApi(api), [api]);

  const [identities, setIdentities] = useState<SendingIdentityRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setIdentities(await identitiesApi.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sending identities");
    } finally {
      setLoading(false);
    }
  }, [identitiesApi]);

  useEffect(() => {
    void load();
  }, [load]);

  async function runAction(identityId: string, action: () => Promise<unknown>, successMessage: string) {
    if (mutatingId) return;
    setMutatingId(identityId);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(successMessage);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lifecycle action failed");
    } finally {
      setMutatingId(null);
    }
  }

  async function activateWithGate(identityId: string) {
    if (mutatingId) return;
    setMutatingId(identityId);
    setError(null);
    setNotice(null);
    try {
      const summary = (await identitiesApi.getDnsSummary(identityId)) as Record<string, unknown>;
      const aggregate = asArray([summary.aggregate])[0] ?? (summary.aggregate as Record<string, unknown> | undefined) ?? {};
      const activationGateMet = Boolean((aggregate as Record<string, unknown>).activationGateMet);
      const reasonCodes = asArray(summary.reasonCodes).map((entry) => asString(entry, "")).filter(Boolean);

      if (!activationGateMet) {
        const proceed = window.confirm(
          `Activation is blocked by DNS readiness gate.\n\nBlockers: ${reasonCodes.join(", ") || "SPF/DKIM/DMARC readiness incomplete"}\n\nChoose OK to proceed with break-glass override.`
        );
        if (!proceed) {
          setError("Activation blocked by DNS gate. Open setup wizard to resolve blockers.");
          return;
        }
        const reason = window.prompt("Break-glass override reason (required):");
        if (!reason || !reason.trim()) {
          setError("Break-glass activation cancelled: reason is required.");
          return;
        }
        await identitiesApi.activate(identityId, { breakGlassReason: reason.trim() });
        setNotice(`Identity ${identityId} activated with break-glass override. Reason captured: ${reason.trim()}`);
      } else {
        await identitiesApi.activate(identityId);
        setNotice(`Identity ${identityId} activated.`);
      }

      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lifecycle action failed");
    } finally {
      setMutatingId(null);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ margin: 0 }}>Sending identities</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>
            First-class identity control surface for CRUD, lifecycle, and DNS setup entrypoints.
          </p>
          <small style={{ color: "#4b5563" }}>
            Lifecycle status and DNS/auth posture are shown separately. New identities typically require DNS setup before activation.
          </small>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Link href="/admin/sending-identities/new">Create identity</Link>
          <button type="button" onClick={() => void load()} disabled={loading || Boolean(mutatingId)}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading sending identities…</p> : null}
      {!loading && identities.length === 0 ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#ffffff", padding: 12 }}>
          <h2 style={{ marginTop: 0 }}>No sending identities</h2>
          <p style={{ marginTop: 6 }}>
            Create your first sending identity to begin DNS/auth setup and lifecycle activation.
          </p>
          <Link href="/admin/sending-identities/new">Create sending identity</Link>
        </article>
      ) : null}

      {!loading && identities.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1100 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>From</th>
                <th style={{ textAlign: "left", padding: 8 }}>Domain</th>
                <th style={{ textAlign: "left", padding: 8 }}>Lifecycle status</th>
                <th style={{ textAlign: "left", padding: 8 }}>DNS/Auth status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Warmup / reputation</th>
                <th style={{ textAlign: "left", padding: 8 }}>Safe send cap</th>
                <th style={{ textAlign: "left", padding: 8 }}>Indicators</th>
                <th style={{ textAlign: "left", padding: 8 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {asArray(identities).map((identity, index) => {
                const id = asString(identity.id, `identity-${index}`);
                const busy = mutatingId === id;
                return (
                  <tr key={id} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>
                      <div>{asString(identity.fromEmail)}</div>
                      <small>{asString(identity.fromName, "n/a")}</small>
                      <div>
                        <small>
                          <Link href={`/admin/sending-identities/${encodeURIComponent(id)}`}>Open detail</Link>
                        </small>
                      </div>
                    </td>
                    <td style={{ padding: 8 }}>
                      <div>{asString(identity.domainName)}</div>
                      <small>{asString(identity.domainType)}</small>
                    </td>
                    <td style={{ padding: 8 }}>{asString(identity.status)}</td>
                    <td style={{ padding: 8 }}>
                      SPF:{String(Boolean(identity.spfStatus))} · DKIM:{String(Boolean(identity.dkimStatus))} · DMARC:
                      {String(Boolean(identity.dmarcStatus))}
                    </td>
                    <td style={{ padding: 8 }}>
                      {asString(identity.warmupState)} · {asString(identity.reputationStatus)}
                    </td>
                    <td style={{ padding: 8 }}>{asString(identity.dailySafeSendCap)}</td>
                    <td style={{ padding: 8 }}>
                      <div>launchReady:{String(Boolean(identity.launchReady))}</div>
                      <div>
                        warning:
                        {String(
                          asString(identity.reputationStatus) === "WARNING" ||
                            asString(identity.reputationStatus) === "CRITICAL"
                        )}
                      </div>
                    </td>
                    <td style={{ padding: 8 }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        <Link href={`/admin/sending-identities/${encodeURIComponent(id)}/edit`}>Edit</Link>
                        <Link href={`/admin/sending-identities/${encodeURIComponent(id)}/setup`}>Set up DNS</Link>
                        <button
                          type="button"
                          disabled={busy || Boolean(mutatingId)}
                          onClick={() => void activateWithGate(id)}
                        >
                          {busy ? "Working…" : "Activate"}
                        </button>
                        <button
                          type="button"
                          disabled={busy || Boolean(mutatingId)}
                          onClick={() => void runAction(id, () => identitiesApi.pause(id), `Identity ${id} paused.`)}
                        >
                          {busy ? "Working…" : "Pause"}
                        </button>
                        <button
                          type="button"
                          disabled={busy || Boolean(mutatingId)}
                          onClick={() => void runAction(id, () => identitiesApi.fail(id), `Identity ${id} marked failed.`)}
                        >
                          {busy ? "Working…" : "Fail"}
                        </button>
                        <button
                          type="button"
                          disabled={busy || Boolean(mutatingId)}
                          onClick={() => {
                            const approved = window.confirm(
                              `Delete sending identity ${id}? This cannot be undone and may affect linked enrollment workflows.`
                            );
                            if (!approved) return;
                            void runAction(id, () => identitiesApi.deleteIdentity(id), `Identity ${id} deleted.`);
                          }}
                        >
                          {busy ? "Working…" : "Delete"}
                        </button>
                      </div>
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

