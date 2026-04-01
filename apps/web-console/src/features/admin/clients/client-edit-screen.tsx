"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { useApi } from "@/providers/api-provider";
import { createClientsApi, type ClientRecord } from "./api/clients-api";
import { ClientForm } from "./client-form";

export function ClientEditScreen({ clientId }: { clientId: string }) {
  const api = useApi();
  const router = useRouter();
  const clientsApi = useMemo(() => createClientsApi(api), [api]);

  const [client, setClient] = useState<ClientRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setClient(await clientsApi.get(clientId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load client");
    } finally {
      setLoading(false);
    }
  }, [clientId, clientsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Edit client</h1>
        <small>
          <Link href={`/admin/clients/${encodeURIComponent(clientId)}`}>Back to detail</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading client…</p> : null}
      {!loading && client ? (
        <ClientForm
          mode="edit"
          initial={client}
          onSuccess={(saved) => {
            const id = typeof saved.id === "string" ? saved.id : clientId;
            router.push(`/admin/clients/${encodeURIComponent(id)}`);
          }}
        />
      ) : null}
    </section>
  );
}

