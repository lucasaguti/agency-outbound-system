"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createSequencePresetsApi } from "./api/sequence-presets-api";

export function SequencePresetDetailScreen({ sequencePresetId }: { sequencePresetId: string }) {
  const api = useApi();
  const presetsApi = useMemo(() => createSequencePresetsApi(api), [api]);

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
      setError(err instanceof Error ? err.message : "Sequence preset action failed");
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setMutating(false);
    }
  }

  const stepDefinitions = asArray(record?.stepDefinitions);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Sequence preset detail</h1>
        <small>
          sequencePresetId: {sequencePresetId} · <Link href="/admin/sequence-presets">Back to sequence presets</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} evidence={evidence} />
      {loading ? <p>Loading sequence preset…</p> : null}

      {!loading && record ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Summary</h2>
            <div>Name: {asString(record.name, "n/a")}</div>
            <div>Status: {asString(record.status, "n/a")}</div>
            <div>Playbook: {asString(record.playbookId, "n/a")}</div>
            <div>Step count: {asString(record.stepCount, "n/a")}</div>
            <div>Updated: {asString(record.updatedAt, "n/a")}</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href={`/admin/sequence-presets/${encodeURIComponent(sequencePresetId)}/edit`}>Edit sequence preset</Link>
              <Link href="/admin/campaigns/new">Open campaign create</Link>
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Step definition summary</h2>
            {stepDefinitions.length === 0 ? <p style={{ margin: 0 }}>No step definitions.</p> : null}
            {stepDefinitions.map((step, index) => (
              <div key={`step-${index}`} style={{ borderTop: index ? "1px solid #f3f4f6" : "none", paddingTop: index ? 8 : 0 }}>
                <div>Step #{asString((step as Record<string, unknown>).stepNumber, String(index + 1))}</div>
                <small>
                  type:{asString((step as Record<string, unknown>).stepType, "n/a")} · waitDays:
                  {asString((step as Record<string, unknown>).waitDays, "n/a")} · recommended:
                  {asArray((step as Record<string, unknown>).recommendedTemplateTypes)
                    .map((item) => asString(item, ""))
                    .filter(Boolean)
                    .join(", ") || "n/a"}
                </small>
              </div>
            ))}
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Lifecycle actions</h2>
            <p style={{ margin: 0 }}>Approve is explicit. Archive lifecycle uses delete in current backend contract.</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => void runAction(() => presetsApi.approve(sequencePresetId), "Sequence preset approved.")}
                disabled={mutating}
              >
                {mutating ? "Working…" : "Approve"}
              </button>
              <button
                type="button"
                onClick={() => void runAction(() => presetsApi.delete(sequencePresetId), "Sequence preset archived (delete endpoint).")}
                disabled={mutating}
              >
                {mutating ? "Working…" : "Archive (delete)"}
              </button>
            </div>
          </article>
        </>
      ) : null}
    </section>
  );
}

