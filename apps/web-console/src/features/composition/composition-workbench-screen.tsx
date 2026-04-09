"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createCompositionApi, type CompositionRunRecord } from "@/features/composition/api/composition-api";
import { useApi } from "@/providers/api-provider";

type SavedView = "ALL" | "FAILED_TODAY" | "CANARY_REVIEW" | "VALIDATION_FAILED" | "FALLBACK_USED";

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function preExecutionLabel(value: unknown): string {
  const status = asString(value, "DRAFT_PROMPT");
  if (status === "APPROVED_FOR_EXECUTION") return "approved";
  if (status === "REJECTED_PRE_EXECUTION") return "rejected";
  if (status === "EXECUTED") return "executed";
  return "draft";
}

function isoOrDash(value: unknown): string {
  const text = asString(value);
  return text || "—";
}

function isToday(iso: string): boolean {
  if (!iso) return false;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  const now = new Date();
  return (
    date.getUTCFullYear() === now.getUTCFullYear() &&
    date.getUTCMonth() === now.getUTCMonth() &&
    date.getUTCDate() === now.getUTCDate()
  );
}

export function CompositionWorkbenchScreen({
  basePath,
  canWrite
}: {
  basePath: "/admin/composition" | "/operator/composition";
  canWrite: boolean;
}) {
  const api = useApi();
  const compositionApi = useMemo(() => createCompositionApi(api), [api]);

  const [rows, setRows] = useState<CompositionRunRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [savedView, setSavedView] = useState<SavedView>("ALL");
  const [status, setStatus] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [providerName, setProviderName] = useState("");
  const [compositionMode, setCompositionMode] = useState("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await compositionApi.listRuns({
        status: status || undefined,
        campaignId: campaignId || undefined,
        providerName: providerName || undefined,
        compositionMode: compositionMode || undefined,
        createdFrom: createdFrom || undefined,
        createdTo: createdTo || undefined,
        fallbackUsed: savedView === "FALLBACK_USED" ? true : undefined,
        reviewRequired: savedView === "CANARY_REVIEW" ? true : undefined,
        limit: 200
      });
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load composition runs");
    } finally {
      setLoading(false);
    }
  }, [campaignId, compositionApi, compositionMode, createdFrom, createdTo, providerName, savedView, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (savedView === "ALL") return rows;
    if (savedView === "FALLBACK_USED") {
      return rows.filter((row) => asString(row.fallbackReason).length > 0);
    }
    if (savedView === "VALIDATION_FAILED") {
      return rows.filter(
        (row) =>
          asString(row.fallbackReason).includes("validation") ||
          asString(row.reviewReason).includes("validation") ||
          asString(row.reviewReason).includes("structured")
      );
    }
    if (savedView === "FAILED_TODAY") {
      return rows.filter((row) => {
        const statusValue = asString(row.status);
        return (
          (statusValue === "FAILED" || statusValue === "REVIEW_REQUIRED") &&
          isToday(asString(row.createdAt))
        );
      });
    }
    if (savedView === "CANARY_REVIEW") {
      return rows.filter((row) => asString(row.status) === "REVIEW_REQUIRED");
    }
    return rows;
  }, [rows, savedView]);

  const summary = useMemo(() => {
    const failed = rows.filter((row) => asString(row.status) === "FAILED").length;
    const reviewNeeded = rows.filter((row) => asString(row.status) === "REVIEW_REQUIRED").length;
    const fallbackUsed = rows.filter((row) => asString(row.fallbackReason).length > 0).length;
    const recentlyCompleted = rows.filter((row) => asString(row.status) === "READY_TO_SEND").length;
    return { failed, reviewNeeded, fallbackUsed, recentlyCompleted };
  }, [rows]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "start", flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0 }}>Composition workbench</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>
            Queue-style triage for composition runs, retries, overrides, and evidence review.
          </p>
        </div>
        <div style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, background: "#ffffff" }}>
          {canWrite ? "Admin actions enabled" : "Read-only mode"}
        </div>
      </header>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(160px,1fr))", gap: 8 }}>
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, background: "#ffffff" }}>
          <strong>{summary.failed}</strong>
          <div>Failed</div>
        </article>
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, background: "#ffffff" }}>
          <strong>{summary.reviewNeeded}</strong>
          <div>Review-needed</div>
        </article>
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, background: "#ffffff" }}>
          <strong>{summary.fallbackUsed}</strong>
          <div>Fallback used</div>
        </article>
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, background: "#ffffff" }}>
          <strong>{summary.recentlyCompleted}</strong>
          <div>Recently completed</div>
        </article>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>
          Saved view
          <br />
          <select value={savedView} onChange={(e) => setSavedView(e.target.value as SavedView)}>
            <option value="ALL">all runs</option>
            <option value="FAILED_TODAY">failed today</option>
            <option value="CANARY_REVIEW">canary review</option>
            <option value="VALIDATION_FAILED">validation failed</option>
            <option value="FALLBACK_USED">fallback used</option>
          </select>
        </label>
        <label>
          Status
          <br />
          <input value={status} onChange={(e) => setStatus(e.target.value)} placeholder="REVIEW_REQUIRED" />
        </label>
        <label>
          Campaign ID
          <br />
          <input value={campaignId} onChange={(e) => setCampaignId(e.target.value)} placeholder="optional" />
        </label>
        <label>
          Provider
          <br />
          <input value={providerName} onChange={(e) => setProviderName(e.target.value)} placeholder="openai" />
        </label>
        <label>
          Mode
          <br />
          <input value={compositionMode} onChange={(e) => setCompositionMode(e.target.value)} placeholder="LLM_*" />
        </label>
        <label>
          From
          <br />
          <input type="datetime-local" value={createdFrom} onChange={(e) => setCreatedFrom(e.target.value)} />
        </label>
        <label>
          To
          <br />
          <input type="datetime-local" value={createdTo} onChange={(e) => setCreatedTo(e.target.value)} />
        </label>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? "Loading…" : "Apply"}
        </button>
      </div>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />

      {!loading && filtered.length === 0 ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, background: "#ffffff", padding: 14 }}>
          <h2 style={{ marginTop: 0 }}>No runs found</h2>
          <p style={{ marginBottom: 0 }}>
            No composition runs matched this queue view. Try relaxing filters or check provider/runtime health if you expect recent traffic.
          </p>
        </article>
      ) : null}

      {!loading && filtered.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10, background: "#ffffff" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1200 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Run</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Pre-execution</th>
                <th style={{ textAlign: "left", padding: 8 }}>Mode</th>
                <th style={{ textAlign: "left", padding: 8 }}>Provider</th>
                <th style={{ textAlign: "left", padding: 8 }}>Fallback</th>
                <th style={{ textAlign: "left", padding: 8 }}>Validation / review</th>
                <th style={{ textAlign: "left", padding: 8 }}>Campaign</th>
                <th style={{ textAlign: "left", padding: 8 }}>Created</th>
                <th style={{ textAlign: "left", padding: 8 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {asArray(filtered).map((entry, index) => {
                const row = asObject(entry);
                return (
                  <tr key={asString(row.id, `composition-run-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{asString(row.id)}</td>
                    <td style={{ padding: 8 }}>{asString(row.status, "unknown")}</td>
                    <td style={{ padding: 8 }}>
                      {preExecutionLabel(row.preExecutionStatus)}
                      {asBoolean(row.approvalRequired, false) ? " · approval-required" : ""}
                    </td>
                    <td style={{ padding: 8 }}>{asString(row.compositionMode, "n/a")}</td>
                    <td style={{ padding: 8 }}>
                      {asString(row.providerName, "n/a")}/{asString(row.providerModel, "n/a")}
                    </td>
                    <td style={{ padding: 8 }}>{asString(row.fallbackReason, "none")}</td>
                    <td style={{ padding: 8 }}>{asString(row.reviewReason, "none")}</td>
                    <td style={{ padding: 8 }}>{asString(row.campaignId, "n/a")}</td>
                    <td style={{ padding: 8 }}>{isoOrDash(row.createdAt)}</td>
                    <td style={{ padding: 8 }}>
                      <Link href={`${basePath}/runs/${asString(row.id, "")}`}>Open</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

