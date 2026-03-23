"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createAdminCatalogApi } from "@/features/admin/catalog/api/admin-catalog-api";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";

type CatalogRecord = Record<string, unknown>;

export function PlaybookDetailScreen({ playbookId }: { playbookId: string }) {
  const api = useApi();
  const catalogApi = useMemo(() => createAdminCatalogApi(api), [api]);

  const [playbook, setPlaybook] = useState<CatalogRecord | null>(null);
  const [versions, setVersions] = useState<CatalogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [detail, versionRows] = await Promise.all([
        catalogApi.getPlaybook(playbookId),
        catalogApi.listPlaybookVersions(playbookId)
      ]);
      setPlaybook(detail);
      setVersions(versionRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load playbook detail");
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
        <h1 style={{ margin: 0 }}>Playbook detail</h1>
        <small>
          playbookId: {playbookId} · <Link href="/admin/playbooks">Back to catalog</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading playbook…</p> : null}

      {!loading && playbook ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Playbook</h2>
            <div>name: {asString(playbook.playbookName)}</div>
            <div>status: {asString(playbook.status)}</div>
            <div>notes: {asString(playbook.notes, "(none)")}</div>
            <div>createdAt: {asString(playbook.createdAt)}</div>
            <div>updatedAt: {asString(playbook.updatedAt)}</div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Versions ({versions.length})</h2>
            {versions.length === 0 ? <p>No versions.</p> : null}
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {asArray(versions).map((version, index) => (
                <li key={asString(version.id, `version-${index}`)}>
                  {asString(version.versionTag)} · status:{asString(version.status)} · id:{asString(version.id)}
                </li>
              ))}
            </ul>
          </article>
        </>
      ) : null}
    </section>
  );
}

