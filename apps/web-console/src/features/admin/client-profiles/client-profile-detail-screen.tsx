"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createClientProfilesApi } from "./api/client-profiles-api";

export function ClientProfileDetailScreen({ profileId }: { profileId: string }) {
  const api = useApi();
  const profilesApi = useMemo(() => createClientProfilesApi(api), [api]);

  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<MutationEvidence | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRecord(await profilesApi.get(profileId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load client profile");
    } finally {
      setLoading(false);
    }
  }, [profileId, profilesApi]);

  useEffect(() => {
    void load();
  }, [load]);

  const allowedSendDays = asArray(record?.allowedSendDays);
  const clientId = asString(record?.clientId, "");

  async function onActivate() {
    if (mutating) return;
    setMutating(true);
    setError(null);
    setNotice(null);
    try {
      const result = await profilesApi.activate(profileId);
      setNotice("Profile activated. One-active-profile semantics may deactivate another profile for this client.");
      setEvidence(getMutationEvidence(result));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to activate profile");
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setMutating(false);
    }
  }

  async function onDelete() {
    if (mutating) return;
    setMutating(true);
    setError(null);
    setNotice(null);
    try {
      const result = await profilesApi.delete(profileId);
      setNotice(`Profile deleted: ${asString(result.id, profileId)}`);
      setEvidence(getMutationEvidence(result));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete profile");
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setMutating(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Client profile detail</h1>
        <small>
          profileId: {profileId} · <Link href="/admin/client-profiles">Back to profile list</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} evidence={evidence} />
      {loading ? <p>Loading profile…</p> : null}

      {!loading && record ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Profile summary</h2>
            <div>Client: {clientId}</div>
            <div>Active: {String(Boolean(record.activeFlag))}</div>
            <div>Reply SLA: {asString(record.replySlaMinutes, "n/a")}</div>
            <div>Updated: {asString(record.updatedAt, "n/a")}</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href={`/admin/client-profiles/${encodeURIComponent(profileId)}/edit`}>Edit profile</Link>
              {clientId ? <Link href={`/admin/clients/${encodeURIComponent(clientId)}`}>Open client detail</Link> : null}
              {clientId ? <Link href={`/admin/clients/${encodeURIComponent(clientId)}/onboarding`}>Open client onboarding</Link> : null}
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Temporal outbound policy</h2>
            <div>Allowed send days: {allowedSendDays.length > 0 ? allowedSendDays.map((day) => asString(day, "")).join(", ") : "none"}</div>
            <div>
              Local window: {asString(record.allowedSendWindowStartLocal, "n/a")} - {asString(record.allowedSendWindowEndLocal, "n/a")}
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Lifecycle actions</h2>
            <p style={{ margin: 0 }}>Activating this profile may deactivate another profile for the same client.</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" onClick={() => void onActivate()} disabled={mutating}>
                {mutating ? "Working…" : "Activate profile"}
              </button>
              <button type="button" onClick={() => void onDelete()} disabled={mutating}>
                {mutating ? "Working…" : "Delete profile"}
              </button>
            </div>
          </article>
        </>
      ) : null}
    </section>
  );
}

