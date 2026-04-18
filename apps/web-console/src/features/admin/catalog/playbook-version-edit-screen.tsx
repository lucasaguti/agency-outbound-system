"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createAdminCatalogApi } from "./api/admin-catalog-api";
import { PlaybookVersionForm } from "./playbook-version-form";

type CatalogRecord = Record<string, unknown>;

export function PlaybookVersionEditScreen({ playbookId, versionId }: { playbookId: string; versionId: string }) {
  const api = useApi();
  const router = useRouter();
  const catalogApi = useMemo(() => createAdminCatalogApi(api), [api]);

  const [version, setVersion] = useState<CatalogRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [immutabilityWarning, setImmutabilityWarning] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await catalogApi.listPlaybookVersions(playbookId);
      const match = rows.find((entry) => asString(entry.id, "") === versionId) ?? null;
      if (!match) {
        setError("Playbook version not found");
        setVersion(null);
      } else {
        setVersion(match);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load playbook version");
    } finally {
      setLoading(false);
    }
  }, [catalogApi, playbookId, versionId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Edit playbook version</h1>
        <small>
          playbookId: {playbookId} · versionId: {versionId} · <Link href={`/admin/playbooks/${encodeURIComponent(playbookId)}`}>Back to playbook detail</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />

      {immutabilityWarning ? (
        <article style={{ border: "1px solid #fca5a5", background: "#fef2f2", borderRadius: 10, padding: 10 }}>
          <strong>Immutability guardrail</strong>
          <p style={{ marginBottom: 0 }}>{immutabilityWarning}</p>
        </article>
      ) : null}

      {loading ? <p>Loading playbook version…</p> : null}
      {!loading && version ? (
        <PlaybookVersionForm
          mode="edit"
          playbookId={playbookId}
          versionId={versionId}
          initial={version}
          onImmutabilityBlocked={setImmutabilityWarning}
          onSuccess={() => {
            router.push(`/admin/playbooks/${encodeURIComponent(playbookId)}?version=${encodeURIComponent(versionId)}`);
          }}
        />
      ) : null}
    </section>
  );
}

