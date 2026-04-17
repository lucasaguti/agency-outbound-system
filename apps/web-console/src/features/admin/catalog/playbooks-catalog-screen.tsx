"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createAdminCatalogApi } from "@/features/admin/catalog/api/admin-catalog-api";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";

type CatalogRecord = Record<string, unknown>;

export function PlaybooksCatalogScreen() {
  const api = useApi();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const catalogApi = useMemo(() => createAdminCatalogApi(api), [api]);

  const [playbooks, setPlaybooks] = useState<CatalogRecord[]>([]);
  const [templates, setTemplates] = useState<CatalogRecord[]>([]);
  const [presets, setPresets] = useState<CatalogRecord[]>([]);
  const [benchmarks, setBenchmarks] = useState<CatalogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextPlaybooks, nextTemplates, nextPresets, nextBenchmarks] = await Promise.all([
        catalogApi.listPlaybooks(),
        catalogApi.listTemplates(),
        catalogApi.listSequencePresets(),
        catalogApi.listBenchmarks()
      ]);
      setPlaybooks(nextPlaybooks);
      setTemplates(nextTemplates);
      setPresets(nextPresets);
      setBenchmarks(nextBenchmarks);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load catalog");
    } finally {
      setLoading(false);
    }
  }, [catalogApi]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const rawNotice = searchParams.get("notice");
    if (rawNotice !== "playbook-deleted") return;

    setNotice("Playbook deleted.");
    void load();
    router.replace(pathname);
  }, [load, pathname, router, searchParams]);

  async function deletePlaybook(playbookId: string) {
    if (mutating) return;
    if (!window.confirm("Delete this playbook? This action cannot be undone.")) return;

    setMutating(true);
    setError(null);
    setNotice(null);
    try {
      await catalogApi.deletePlaybook(playbookId);
      router.push("/admin/playbooks?notice=playbook-deleted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete playbook");
    } finally {
      setMutating(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ margin: 0 }}>Playbooks, templates, sequence presets</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>Catalog and playbook authoring controls from live admin endpoints.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/admin/playbooks/new">Create playbook</Link>
          <button type="button" onClick={() => void load()} disabled={loading || mutating}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading catalog…</p> : null}

      {!loading ? (
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(2,minmax(280px,1fr))" }}>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Playbooks ({playbooks.length})</h2>
            {playbooks.length === 0 ? <p>No playbooks.</p> : null}
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {playbooks.map((row, index) => (
                <li key={asString(row.id, `playbook-${index}`)}>
                  <Link href={`/admin/playbooks/${asString(row.id, "")}`}>{asString(row.playbookName)}</Link>
                  <small> · status:{asString(row.status)} · id:{asString(row.id)} · </small>
                  <Link href={`/admin/playbooks/${encodeURIComponent(asString(row.id, ""))}/edit`}>Edit</Link>
                  <small> · </small>
                  <button
                    type="button"
                    onClick={() => void deletePlaybook(asString(row.id, ""))}
                    disabled={mutating || loading}
                    style={{ padding: 0, border: "none", background: "transparent", color: "#991b1b", cursor: "pointer" }}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Templates ({templates.length})</h2>
            {templates.length === 0 ? <p>No templates.</p> : null}
            <div style={{ marginBottom: 6 }}>
              <Link href="/admin/templates">Open template management surface</Link>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {templates.map((row, index) => (
                <li key={asString(row.id, `template-${index}`)}>
                  {asString(row.templateName)} · status:{asString(row.status)} · id:{asString(row.id)}
                </li>
              ))}
            </ul>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Sequence presets ({presets.length})</h2>
            {presets.length === 0 ? <p>No sequence presets.</p> : null}
            <div style={{ marginBottom: 6 }}>
              <Link href="/admin/sequence-presets">Open sequence preset management surface</Link>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {presets.map((row, index) => (
                <li key={asString(row.id, `preset-${index}`)}>
                  {asString(row.presetName)} · status:{asString(row.status)} · id:{asString(row.id)}
                </li>
              ))}
            </ul>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Benchmark profiles ({benchmarks.length})</h2>
            {benchmarks.length === 0 ? <p>No benchmarks.</p> : null}
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {asArray(benchmarks).map((row, index) => (
                <li key={asString(row.id, `benchmark-${index}`)}>
                  {asString(row.profileName)} · id:{asString(row.id)}
                </li>
              ))}
            </ul>
          </article>
        </div>
      ) : null}
    </section>
  );
}

