"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createLlmControlPlaneApi,
  type LlmControlPlaneRuntimeRecord,
  type LlmUsageSummary
} from "@/features/llm-control-plane/api/llm-control-plane-api";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { useApi } from "@/providers/api-provider";

export function LlmControlPlaneScreen() {
  const api = useApi();
  const llmApi = useMemo(() => createLlmControlPlaneApi(api), [api]);

  const [runtime, setRuntime] = useState<LlmControlPlaneRuntimeRecord | null>(null);
  const [usage, setUsage] = useState<LlmUsageSummary | null>(null);
  const [executions, setExecutions] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [promptVersion, setPromptVersion] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [runtimeRes, usageRes, executionsRes] = await Promise.all([
        llmApi.getRuntimeSettings(),
        llmApi.getUsage(),
        llmApi.listExecutions(25)
      ]);
      setRuntime(runtimeRes);
      setUsage(usageRes);
      setExecutions(executionsRes);
      const currentPrompt = runtimeRes?.persisted?.promptVersion;
      setPromptVersion(typeof currentPrompt === "string" ? currentPrompt : "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load LLM control plane");
    } finally {
      setLoading(false);
    }
  }, [llmApi]);

  useEffect(() => {
    void load();
  }, [load]);

  const mutate = useCallback(
    async (name: string, fn: () => Promise<unknown>) => {
      setBusy(name);
      setError(null);
      try {
        await fn();
        await load();
      } catch (err) {
        setError(err instanceof Error ? err.message : `${name} failed`);
      } finally {
        setBusy(null);
      }
    },
    [load]
  );

  const effective = runtime?.effective ?? {};
  const persisted = runtime?.persisted ?? {};
  const policy = typeof effective.policy === "object" && effective.policy ? (effective.policy as Record<string, unknown>) : null;
  const approved = Array.isArray(persisted.approvedPromptVersions)
    ? persisted.approvedPromptVersions.filter((item): item is string => typeof item === "string")
    : [];

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>Admin LLM Assist Control Plane</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>
            Runtime toggles, kill switch, prompt version control, usage/failures, and recent execution visibility.
          </p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading || busy !== null}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      {error ? (
        <div style={{ border: "1px solid #fecaca", borderRadius: 10, padding: 10, background: "#fef2f2", color: "#991b1b" }}>{error}</div>
      ) : null}

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Status summary</h2>
        <p style={{ margin: 0 }}><strong>Enabled:</strong> {String(effective.enabled ?? "unknown")}</p>
        <p style={{ margin: 0 }}><strong>Mode:</strong> {String(effective.mode ?? "unknown")}</p>
        <p style={{ margin: 0 }}><strong>Kill switch:</strong> {String(effective.killSwitchEnabled ?? "unknown")}</p>
        <p style={{ margin: 0 }}><strong>Prompt version:</strong> {String(effective.promptVersion ?? "n/a")}</p>
        <p style={{ margin: 0 }}><strong>Canary percent (read-only):</strong> {String(effective.canaryPercent ?? 0)}%</p>
        <p style={{ margin: 0 }}><strong>Allowed modes:</strong> {Array.isArray(policy?.allowedModes) ? policy?.allowedModes.join(", ") : "unknown"}</p>
        <p style={{ margin: 0 }}><strong>Wiring ready:</strong> {String(policy?.wiringReady ?? "unknown")}</p>
        <p style={{ margin: 0 }}><strong>Policy compliant:</strong> {String(policy?.policyCompliant ?? "unknown")}</p>
        <p style={{ margin: 0 }}><strong>Production-live compliant:</strong> {String(policy?.productionLiveCompliant ?? "unknown")}</p>
        {!Boolean(policy?.productionLiveCompliant) ? (
          <EmptyStatePanel
            state="read_only_canary"
            title="Live mode is intentionally constrained"
            description="Runtime can be wiring-ready while still not production-live compliant."
            whyNow="Policy allows safe wiring visibility before production-live compliance is explicitly satisfied."
            whatChangesNext="Once policy turns production-live compliant, live execution can be enabled without changing this screen."
            nextSteps={[
              "Confirm provider policy posture in system operations.",
              "Validate allowed modes include intended live mode.",
              "Enable live only after compliance is explicitly true."
            ]}
          />
        ) : null}
      </article>

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Actions</h2>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" onClick={() => void mutate("enable", () => llmApi.enable())} disabled={busy !== null}>Enable live</button>
          <button type="button" onClick={() => void mutate("disable", () => llmApi.disable())} disabled={busy !== null}>Disable live</button>
          <button type="button" onClick={() => void mutate("kill-switch", () => llmApi.openKillSwitch())} disabled={busy !== null}>Open kill switch</button>
          <button type="button" onClick={() => void mutate("clear-kill-switch", () => llmApi.clearKillSwitch())} disabled={busy !== null}>Clear kill switch</button>
          <button type="button" onClick={() => void mutate("run-preflight", () => llmApi.runPreflight())} disabled={busy !== null}>Run preflight</button>
        </div>

        <div style={{ display: "grid", gap: 8, marginTop: 6 }}>
          <label style={{ display: "grid", gap: 4 }}>
            <span>Approved prompt version</span>
            <select value={promptVersion} onChange={(e) => setPromptVersion(e.target.value)} disabled={busy !== null}>
              <option value="">Select prompt version</option>
              {approved.map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => void mutate("prompt-version-select", () => llmApi.selectPromptVersion(promptVersion))}
            disabled={busy !== null || promptVersion.trim().length === 0}
          >
            Select approved prompt version
          </button>
        </div>
      </article>

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Usage and failures</h2>
        <p style={{ margin: 0 }}><strong>Executions today:</strong> {usage?.executionsToday ?? 0}</p>
        <p style={{ margin: 0 }}><strong>Executions last hour:</strong> {usage?.executionsLastHour ?? 0}</p>
        <p style={{ margin: 0 }}><strong>Total tokens today:</strong> {usage?.tokenUsageToday?.totalTokens ?? 0}</p>
        <p style={{ margin: 0 }}><strong>Failures by class:</strong> {usage?.failuresByClass?.map((x) => `${x.failureClass}:${x.count}`).join(", ") || "none"}</p>
      </article>

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0 }}>Recent executions</h2>
        {executions.length === 0 ? (
          <EmptyStatePanel
            state="awaiting_first_run"
            title="No executions recorded yet"
            description="Execution history will appear after the first accepted assist run."
            whyNow="This surface is read-only for execution evidence and does not create runs by itself."
            whatChangesNext="After a run is accepted and processed, this table becomes available automatically."
          />
        ) : null}
      {executions.length > 0 ? (
          <div style={{ overflowX: "auto", border: "1px solid #f3f4f6", borderRadius: 8 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left", padding: 8 }}>Execution</th>
                  <th style={{ textAlign: "left", padding: 8 }}>Type</th>
                  <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                  <th style={{ textAlign: "left", padding: 8 }}>Failure class</th>
                  <th style={{ textAlign: "left", padding: 8 }}>Prompt</th>
                </tr>
              </thead>
              <tbody>
                {executions.map((row, index) => {
                  const id = typeof row.executionId === "string" ? row.executionId : `execution-${index}`;
                  return (
                    <tr key={id} style={{ borderTop: "1px solid #f3f4f6" }}>
                      <td style={{ padding: 8 }}>{String(row.executionId ?? "-")}</td>
                      <td style={{ padding: 8 }}>{String(row.candidateType ?? "-")}</td>
                      <td style={{ padding: 8 }}>{String(row.status ?? "-")}</td>
                      <td style={{ padding: 8 }}>{String(row.failureClass ?? "-")}</td>
                      <td style={{ padding: 8 }}>{String(row.promptVersion ?? "-")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </article>
    </section>
  );
}

