"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { SystemOpsLiveToolbar } from "@/components/observability/system-ops-live-toolbar";
import { DependencyStatusCards } from "@/components/system-operations/dependency-status-cards";
import { PreflightChecklistResults } from "@/components/system-operations/preflight-checklist-results";
import { PreflightEvidenceTimeline } from "@/components/system-operations/preflight-evidence-timeline";
import { PreflightHistoryTable } from "@/components/system-operations/preflight-history-table";
import { PreflightRunPanel } from "@/components/system-operations/preflight-run-panel";
import { RuntimeStatusGrid } from "@/components/system-operations/runtime-status-grid";
import { formatTime } from "@/components/system-operations/system-ops-shared";
import {
  createSystemOperationsApi,
  type PreflightFreshness,
  type PreflightRunDetail,
  type PreflightRunHistoryRecord,
  type SystemHealthSnapshot
} from "@/features/system-operations/api/system-operations-api";
import { useSystemOpsLivePolling } from "@/hooks/useSystemOpsLivePolling";
import { describeDataAge } from "@/lib/observability/data-age";
import { useApi } from "@/providers/api-provider";

export function SystemOperationsScreen({ surface }: { surface: "admin" | "operator" }) {
  const api = useApi();
  const systemApi = useMemo(() => createSystemOperationsApi(api), [api]);

  const [health, setHealth] = useState<SystemHealthSnapshot | null>(null);
  const [history, setHistory] = useState<PreflightRunHistoryRecord[]>([]);
  const [selectedRun, setSelectedRun] = useState<PreflightRunDetail | null>(null);
  const [freshness, setFreshness] = useState<PreflightFreshness | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);

  const load = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const [healthSnapshot, preflightHistory, latest] = await Promise.all([
        systemApi.getHealth(),
        systemApi.getPreflightHistory(20),
        systemApi.getLatestPreflight()
      ]);

      const freshnessResult = await systemApi.getPreflightFreshness();

      setHealth(healthSnapshot);
      setHistory(preflightHistory);
      setSelectedRun(latest);
      setFreshness(freshnessResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load system operations data");
    } finally {
      if (!options?.silent) {
        setLoading(false);
      }
    }
  }, [systemApi]);

  const livePolling = useSystemOpsLivePolling({
    initialLiveMode: "auto",
    state: {
      healthStatus: health?.status ?? null,
      latestPreflightStatus: selectedRun?.status ?? null
    },
    refresh: async () => {
      await load({ silent: true });
    }
  });

  const pollingMeta = describeDataAge({
    timestamp: livePolling.lastSuccessAt,
    expectedIntervalMs: livePolling.intervalMs
  });

  useEffect(() => {
    void load({ silent: false });
  }, [load]);

  const selectRun = useCallback(
    async (runId: string) => {
      try {
        const detail = await systemApi.getPreflightDetail(runId);
        if (detail) {
          setSelectedRun(detail);
        }
      } catch {
        // ignore selection errors to avoid replacing top-level state
      }
    },
    [systemApi]
  );

  const runPreflight = useCallback(async () => {
    setRunning(true);
    setRunError(null);
    try {
      const result = await systemApi.runPreflight();
      setSelectedRun(result);
      await load();
    } catch (err) {
      setRunError(err instanceof Error ? err.message : "Failed to run preflight");
    } finally {
      setRunning(false);
    }
  }, [load, systemApi]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>{surface === "admin" ? "Admin" : "Operator"} System Operations</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>
            Runtime health, preflight execution, recent run history, and evidence timeline.
          </p>
        </div>
        <button type="button" onClick={() => void livePolling.manualRefresh()} disabled={loading || running || livePolling.running}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      <SystemOpsLiveToolbar
        liveMode={livePolling.liveMode}
        onLiveMode={livePolling.setLiveMode}
        running={livePolling.running}
        cadenceLabel={livePolling.cadenceLabel}
        paused={livePolling.paused}
        pauseReason={livePolling.pauseReason}
        refreshState={livePolling.refreshState}
        backoffTier={livePolling.backoffTier}
        lastSuccessAt={livePolling.lastSuccessAt}
        lastError={livePolling.lastError}
        onManualRefresh={livePolling.manualRefresh}
        policyReason={livePolling.policyReason}
      />

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 10, display: "grid", gap: 6 }}>
        <strong>Refresh metadata</strong>
        <small>Last successful update: {formatTime(livePolling.lastSuccessAt)}</small>
        <small>Current data age: {pollingMeta.ageLabel}</small>
        <small>Data age state: {pollingMeta.state}</small>
        <small>Consecutive refresh failures: {livePolling.consecutiveFailures}</small>
      </article>

      {error ? (
        <div style={{ border: "1px solid #fecaca", borderRadius: 10, padding: 10, background: "#fef2f2", color: "#991b1b" }}>
          {error}
        </div>
      ) : null}

      <DependencyStatusCards health={health} />
      <RuntimeStatusGrid health={health} />
      {health?.operational?.llmModePolicy ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
          <h2 style={{ margin: 0 }}>LLM mode policy posture</h2>
          <small>
            Wiring readiness and production-live readiness are tracked separately to prevent mock mode from masquerading as live readiness.
          </small>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(240px,1fr))", gap: 10 }}>
            {(["assist", "composition"] as const).map((domain) => {
              const row = health.operational?.llmModePolicy?.[domain];
              if (!row) return null;
              return (
                <section key={domain} style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 10, display: "grid", gap: 4 }}>
                  <strong style={{ textTransform: "capitalize" }}>{domain}</strong>
                  <small>Mode: {row.mode}</small>
                  <small>Allowed: {row.allowedModes.join(", ")}</small>
                  <small>Wiring ready: {row.wiringReady ? "yes" : "no"}</small>
                  <small>Policy compliant: {row.policyCompliant ? "yes" : "no"}</small>
                  <small>Production-live compliant: {row.productionLiveCompliant ? "yes" : "no"}</small>
                </section>
              );
            })}
          </div>
        </article>
      ) : null}
      <PreflightRunPanel latest={selectedRun} running={running} runError={runError} onRun={() => void runPreflight()} />
      {freshness ? (
        <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
          <strong>Preflight freshness</strong>
          <small>Status: {freshness.status}</small>
          <small>Stale: {freshness.stale ? "yes" : "no"}</small>
          <small>Threshold hours: {freshness.thresholdHours}</small>
          <small>Latest completed: {freshness.latestCompletedAt ?? "none"}</small>
          <small>Latest run: {freshness.latestRunId ?? "none"}</small>
          <small>{freshness.details}</small>
        </article>
      ) : null}
      <PreflightHistoryTable rows={history} selectedRunId={selectedRun?.runId ?? null} onSelectRun={(runId) => void selectRun(runId)} />
      <PreflightChecklistResults run={selectedRun} />
      <PreflightEvidenceTimeline run={selectedRun} />
    </section>
  );
}

