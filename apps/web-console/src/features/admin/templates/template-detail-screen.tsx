"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createTemplatesApi } from "./api/templates-api";

export function TemplateDetailScreen({ templateId }: { templateId: string }) {
  const api = useApi();
  const templatesApi = useMemo(() => createTemplatesApi(api), [api]);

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
      setRecord(await templatesApi.get(templateId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load template");
    } finally {
      setLoading(false);
    }
  }, [templateId, templatesApi]);

  useEffect(() => {
    void load();
  }, [load]);

  async function runAction(action: () => Promise<unknown>, success: string) {
    if (mutating) return;
    setMutating(true);
    setError(null);
    setNotice(null);
    try {
      const result = await action();
      setNotice(success);
      setEvidence(getMutationEvidence(result));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Template action failed");
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setMutating(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Template detail</h1>
        <small>
          templateId: {templateId} · <Link href="/admin/templates">Back to templates</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} evidence={evidence} />
      {loading ? <p>Loading template…</p> : null}

      {!loading && record ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Summary</h2>
            <div>Name: {asString(record.templateName, "n/a")}</div>
            <div>Type: {asString(record.templateType, "n/a")}</div>
            <div>Status: {asString(record.status, "n/a")}</div>
            <div>Playbook: {asString(record.playbookId, "n/a")}</div>
            <div>Subject framework: {asString(record.subjectFramework, "n/a")}</div>
            <div>Max ideas allowed: {asString(record.maxIdeasAllowed, "n/a")}</div>
            <div>Personalization mode: {asString(record.personalizationModeSupported, "n/a")}</div>
            <div>Updated: {asString(record.updatedAt, "n/a")}</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href={`/admin/templates/${encodeURIComponent(templateId)}/edit`}>Edit template</Link>
              <Link href="/admin/campaigns/new">Open campaign create</Link>
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Lifecycle actions</h2>
            <p style={{ margin: 0 }}>Approve and archive mirror backend template lifecycle semantics.</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" onClick={() => void runAction(() => templatesApi.approve(templateId), "Template approved.")} disabled={mutating}>
                {mutating ? "Working…" : "Approve"}
              </button>
              <button type="button" onClick={() => void runAction(() => templatesApi.archive(templateId), "Template archived.")} disabled={mutating}>
                {mutating ? "Working…" : "Archive"}
              </button>
            </div>
          </article>
        </>
      ) : null}
    </section>
  );
}

