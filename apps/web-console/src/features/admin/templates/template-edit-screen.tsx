"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { useApi } from "@/providers/api-provider";
import { createTemplatesApi } from "./api/templates-api";
import { TemplateForm } from "./template-form";

export function TemplateEditScreen({ templateId }: { templateId: string }) {
  const api = useApi();
  const router = useRouter();
  const templatesApi = useMemo(() => createTemplatesApi(api), [api]);

  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Edit template</h1>
        <small>
          <Link href={`/admin/templates/${encodeURIComponent(templateId)}`}>Back to detail</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading template…</p> : null}
      {!loading && record ? (
        <TemplateForm
          mode="edit"
          initial={record}
          onSuccess={(saved) => {
            const id = typeof saved.id === "string" ? saved.id : templateId;
            router.push(`/admin/templates/${encodeURIComponent(id)}`);
          }}
        />
      ) : null}
    </section>
  );
}

