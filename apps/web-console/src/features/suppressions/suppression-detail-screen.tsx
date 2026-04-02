"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createSuppressionsApi, type SuppressionRecord } from "./api/suppressions-api";
import { SuppressionForm, type SuppressionFormPrefill } from "./suppression-form";

export function SuppressionDetailScreen({
  suppressionId,
  basePath,
  readOnly
}: {
  suppressionId: string;
  basePath: string;
  readOnly?: boolean;
}) {
  const api = useApi();
  const suppressionsApi = useMemo(() => createSuppressionsApi(api), [api]);

  const [record, setRecord] = useState<SuppressionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<MutationEvidence | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRecord(await suppressionsApi.get(suppressionId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load suppression");
    } finally {
      setLoading(false);
    }
  }, [suppressionId, suppressionsApi]);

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
      setError(err instanceof Error ? err.message : "Suppression action failed");
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setMutating(false);
    }
  }

  const prefill: SuppressionFormPrefill = {
    scope: (asString(record?.scope, "CAMPAIGN") as SuppressionFormPrefill["scope"]) ?? "CAMPAIGN",
    reason: (asString(record?.reason, "COOLDOWN") as SuppressionFormPrefill["reason"]) ?? "COOLDOWN",
    clientId: asString(record?.clientId, "") === "—" ? "" : asString(record?.clientId, ""),
    campaignId: asString(record?.campaignId, "") === "—" ? "" : asString(record?.campaignId, ""),
    contactId: asString(record?.contactId, "") === "—" ? "" : asString(record?.contactId, ""),
    email: asString(record?.email, "") === "—" ? "" : asString(record?.email, ""),
    cooldownEndsAt: asString(record?.cooldownEndsAt, "") === "—" ? "" : asString(record?.cooldownEndsAt, ""),
    sourceCampaignId: asString(record?.sourceCampaignId, "") === "—" ? "" : asString(record?.sourceCampaignId, ""),
    sourceThreadId: asString(record?.sourceThreadId, "") === "—" ? "" : asString(record?.sourceThreadId, ""),
    activeFlag: record?.activeFlag === false ? false : true
  };

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Suppression detail</h1>
        <small>
          suppressionId: {suppressionId} · <Link href={basePath}>Back to suppressions</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} evidence={evidence} />
      {loading ? <p>Loading suppression…</p> : null}

      {!loading && record ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Scope and context</h2>
            <div>Scope: {asString(record.scope, "n/a")}</div>
            <div>Reason: {asString(record.reason, "n/a")}</div>
            <div>Active: {String(Boolean(record.activeFlag))}</div>
            <div>Client: {asString(record.clientId, "n/a")}</div>
            <div>Campaign: {asString(record.campaignId, "n/a")}</div>
            <div>Contact: {asString(record.contactId, "n/a")}</div>
            <div>Email: {asString(record.email, "n/a")}</div>
            <div>Cooldown ends at: {asString(record.cooldownEndsAt, "n/a")}</div>
            <div>Source campaign: {asString(record.sourceCampaignId, "n/a")}</div>
            <div>Source thread: {asString(record.sourceThreadId, "n/a")}</div>
            <div>Updated: {asString(record.updatedAt, "n/a")}</div>
            {asString(record.sourceThreadId, "") !== "—" ? (
              <div>
                <Link href={`/operator/threads/${encodeURIComponent(asString(record.sourceThreadId, ""))}`}>Open source thread</Link>
              </div>
            ) : null}
          </article>

          {!readOnly ? (
            <>
              <SuppressionForm
                mode="edit"
                initial={record}
                prefill={prefill}
                onSuccess={(saved) => {
                  setNotice(`Suppression updated: ${asString(saved.id)}`);
                  setEvidence(getMutationEvidence(saved));
                  void load();
                }}
              />

              <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
                <h2 style={{ marginTop: 0, marginBottom: 0 }}>Lifecycle actions</h2>
                <p style={{ margin: 0 }}>Clear deactivates suppression while preserving record; delete removes record.</p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" disabled={mutating} onClick={() => void runAction(() => suppressionsApi.clear(suppressionId), "Suppression cleared.")}>
                    {mutating ? "Working…" : "Clear suppression"}
                  </button>
                  <button type="button" disabled={mutating} onClick={() => void runAction(() => suppressionsApi.delete(suppressionId), "Suppression deleted.")}>
                    {mutating ? "Working…" : "Delete suppression"}
                  </button>
                </div>
              </article>
            </>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

