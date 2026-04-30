"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createSendingIdentitiesApi, type SendingIdentityMutationInput } from "@/features/admin/sending-identities/api/create-sending-identities-api";
import { useApi } from "@/providers/api-provider";
import { SendingIdentityForm } from "./shared/sending-identity-form";

export function SendingIdentityCreateScreen() {
  const api = useApi();
  const router = useRouter();
  const identitiesApi = useMemo(() => createSendingIdentitiesApi(api), [api]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(payload: SendingIdentityMutationInput) {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const created = await identitiesApi.createIdentity(payload);
      setNotice(`Sending identity created: ${String(created.id ?? "(unknown)")}`);
      const id = typeof created.id === "string" ? created.id : "";
      if (id) {
        router.push(`/admin/sending-identities/${encodeURIComponent(id)}/setup`);
      } else {
        router.push("/admin/sending-identities");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create sending identity");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Create sending identity</h1>
        <small>
          <Link href="/admin/sending-identities">Back to sending identities</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={notice} />
      <SendingIdentityForm mode="create" submitting={submitting} onSubmit={onSubmit} />
    </section>
  );
}

