"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asObject } from "@/features/admin/shared/value-utils";
import { createSendingIdentitiesApi, type SendingIdentityMutationInput } from "@/features/admin/sending-identities/api/create-sending-identities-api";
import { useApi } from "@/providers/api-provider";
import { SendingIdentityForm } from "./shared/sending-identity-form";

export function SendingIdentityEditScreen({ identityId }: { identityId: string }) {
  const api = useApi();
  const router = useRouter();
  const identitiesApi = useMemo(() => createSendingIdentitiesApi(api), [api]);

  const [identity, setIdentity] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setIdentity(await identitiesApi.getIdentity(identityId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sending identity");
    } finally {
      setLoading(false);
    }
  }, [identitiesApi, identityId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSubmit(payload: SendingIdentityMutationInput) {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await identitiesApi.updateIdentity(identityId, payload);
      setIdentity(updated);
      setNotice(`Sending identity updated: ${String(updated.id ?? identityId)}`);
      router.push(`/admin/sending-identities/${encodeURIComponent(identityId)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update sending identity");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Edit sending identity</h1>
        <small>
          <Link href={`/admin/sending-identities/${encodeURIComponent(identityId)}`}>Back to detail</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading sending identity…</p> : null}
      {!loading && identity ? (
        <SendingIdentityForm mode="edit" initial={asObject(identity)} submitting={submitting} onSubmit={onSubmit} />
      ) : null}
    </section>
  );
}

