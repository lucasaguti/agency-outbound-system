"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createAdminCatalogApi } from "./api/admin-catalog-api";
import { PlaybookForm } from "./playbook-form";

export function PlaybookEditScreen({ playbookId }: { playbookId: string }) {
  const api = useApi();
  const router = useRouter();
  const catalogApi = useMemo(() => createAdminCatalogApi(api), [api]);

  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRecord(await catalogApi.getPlaybook(playbookId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load playbook");
    } finally {
      setLoading(false);
    }
  }, [catalogApi, playbookId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Edit playbook</h1>
        <small>
          <Link href={`/admin/playbooks/${encodeURIComponent(playbookId)}`}>Back to detail</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading playbook…</p> : null}
      {!loading && record ? (
        <PlaybookForm
          mode="edit"
          initial={record}
          onSuccess={(saved) => {
            const id = asString(saved.id, playbookId);
            router.push(`/admin/playbooks/${encodeURIComponent(id)}`);
          }}
        />
      ) : null}
    </section>
  );
}

