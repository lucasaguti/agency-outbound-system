"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { useApi } from "@/providers/api-provider";
import { createSequencePresetsApi, type SequencePresetRecord } from "./api/sequence-presets-api";
import { SequencePresetForm } from "./sequence-preset-form";

export function SequencePresetEditScreen({ sequencePresetId }: { sequencePresetId: string }) {
  const api = useApi();
  const router = useRouter();
  const presetsApi = useMemo(() => createSequencePresetsApi(api), [api]);

  const [record, setRecord] = useState<SequencePresetRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRecord(await presetsApi.get(sequencePresetId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sequence preset");
    } finally {
      setLoading(false);
    }
  }, [presetsApi, sequencePresetId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Edit sequence preset</h1>
        <small>
          <Link href={`/admin/sequence-presets/${encodeURIComponent(sequencePresetId)}`}>Back to detail</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading sequence preset…</p> : null}
      {!loading && record ? (
        <SequencePresetForm
          mode="edit"
          initial={record}
          onSuccess={(saved) => {
            const id = typeof saved.id === "string" ? saved.id : sequencePresetId;
            router.push(`/admin/sequence-presets/${encodeURIComponent(id)}`);
          }}
        />
      ) : null}
    </section>
  );
}

