"use client";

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

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ margin: 0 }}>Sending identities</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>
            Status evidence with lifecycle controls (activate, pause, fail).
          </p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading || Boolean(mutatingId)}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading sending identities…</p> : null}
      {!loading && identities.length === 0 ? <p>No sending identities.</p> : null}

      {!loading && identities.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1100 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>From</th>
                <th style={{ textAlign: "left", padding: 8 }}>Domain</th>
                <th style={{ textAlign: "left", padding: 8 }}>Lifecycle</th>
                <th style={{ textAlign: "left", padding: 8 }}>Auth</th>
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
                        <button
                          type="button"
                          disabled={busy || Boolean(mutatingId)}
                          onClick={() => void runAction(id, () => identitiesApi.activate(id), `Identity ${id} activated.`)}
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

