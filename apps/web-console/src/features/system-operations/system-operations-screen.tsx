"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ReasonCodeEvidenceLinks } from "@/components/observability/reason-code-evidence-links";
import { RuntimeTimelinePanel, type RuntimeTimelineFilter } from "@/components/observability/runtime-timeline-panel";
import { ActiveIncidentsPanel } from "@/components/observability/active-incidents-panel";
import { SystemOpsSummaryCards } from "@/components/observability/system-ops-summary-cards";
import { SystemOpsLiveToolbar } from "@/components/observability/system-ops-live-toolbar";
import { DependencyStatusCards } from "@/components/system-operations/dependency-status-cards";
import { PreflightChecklistResults } from "@/components/system-operations/preflight-checklist-results";
import { PreflightEvidenceTimeline } from "@/components/system-operations/preflight-evidence-timeline";
import { PreflightHistoryTable } from "@/components/system-operations/preflight-history-table";
import { PreflightRunPanel } from "@/components/system-operations/preflight-run-panel";
import { RuntimeStatusGrid } from "@/components/system-operations/runtime-status-grid";
import { formatTime } from "@/components/system-operations/system-ops-shared";
import { createObservabilityApi, type TimelineEventRecord } from "@/features/observability/api/observability-api";
import {
  createSystemOperationsApi,
  type PreflightFreshness,
  type PreflightRunDetail,
  type PreflightRunHistoryRecord,
  type SystemHealthSnapshot
} from "@/features/system-operations/api/system-operations-api";
import { useSystemOpsLivePolling } from "@/hooks/useSystemOpsLivePolling";
import { describeDataAge } from "@/lib/observability/data-age";
import {
  buildTimelinePollingState,
  mergeTimelinePollingRows,
  SYSTEM_OPS_TIMELINE_LIMIT,
  SYSTEM_OPS_TIMELINE_POLL_INTERVAL_MS
} from "@/lib/observability/timeline-polling";
import { useApi } from "@/providers/api-provider";

export function SystemOperationsScreen({ surface }: { surface: "admin" | "operator" }) {
  const api = useApi();
  const systemApi = useMemo(() => createSystemOperationsApi(api), [api]);
  const observabilityApi = useMemo(() => createObservabilityApi(api), [api]);

  const [health, setHealth] = useState<SystemHealthSnapshot | null>(null);
  const [previousHealth, setPreviousHealth] = useState<SystemHealthSnapshot | null>(null);
  const [history, setHistory] = useState<PreflightRunHistoryRecord[]>([]);
  const [selectedRun, setSelectedRun] = useState<PreflightRunDetail | null>(null);
  const [freshness, setFreshness] = useState<PreflightFreshness | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [timelineRows, setTimelineRows] = useState<TimelineEventRecord[]>([]);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [timelineError, setTimelineError] = useState<string | null>(null);
  const [timelineFilter, setTimelineFilter] = useState<RuntimeTimelineFilter | null>(null);
  const [timelineNewItemIds, setTimelineNewItemIds] = useState<Set<string>>(new Set());
  const [timelineLastSuccessAt, setTimelineLastSuccessAt] = useState<string | null>(null);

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

      setPreviousHealth((current) => current ?? healthSnapshot);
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

  const timelineMeta = describeDataAge({
    timestamp: timelineLastSuccessAt,
    expectedIntervalMs: SYSTEM_OPS_TIMELINE_POLL_INTERVAL_MS
  });

  useEffect(() => {
    void load({ silent: false });
  }, [load]);

  const loadTimeline = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setTimelineLoading(true);
    }
    try {
      const rows = await observabilityApi.timeline({
        entityType: "system_ops",
        limit: SYSTEM_OPS_TIMELINE_LIMIT
      });

      setTimelineRows((previous) => {
        const baseline = buildTimelinePollingState(previous);
        const merged = mergeTimelinePollingRows(baseline, rows, SYSTEM_OPS_TIMELINE_LIMIT);
        setTimelineNewItemIds(new Set(merged.newItemIds));
        return merged.rows;
      });

      setTimelineError(null);
      setTimelineLastSuccessAt(new Date().toISOString());
    } catch (error) {
      setTimelineError(error instanceof Error ? error.message : "Timeline refresh failed");
    } finally {
      if (!options?.silent) {
        setTimelineLoading(false);
      }
    }
  }, [observabilityApi]);

  useEffect(() => {
    void loadTimeline({ silent: false });
  }, [loadTimeline]);

  useEffect(() => {
    if (livePolling.paused) {
      return;
    }
    const handle = window.setInterval(() => {
      void loadTimeline({ silent: true });
    }, SYSTEM_OPS_TIMELINE_POLL_INTERVAL_MS);
    return () => {
      window.clearInterval(handle);
    };
  }, [livePolling.paused, loadTimeline]);

  useEffect(() => {
    if (timelineNewItemIds.size === 0) {
      return;
    }
    const handle = window.setTimeout(() => {
      setTimelineNewItemIds(new Set());
    }, 30_000);
    return () => {
      window.clearTimeout(handle);
    };
  }, [timelineNewItemIds]);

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

  const onOpenRelatedPanel = useCallback((anchor: string) => {
    if (typeof window !== "undefined") {
      window.location.hash = anchor;
    }
  }, []);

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
        <small>Timeline data age: {timelineMeta.ageLabel}</small>
      </article>

      <ActiveIncidentsPanel
        health={health}
        latestPreflight={selectedRun}
        onOpenTimelineFilter={(filter) => {
          setTimelineFilter(filter);
          onOpenRelatedPanel("#runtime-timeline");
        }}
        onOpenRelatedPanel={onOpenRelatedPanel}
      />

      <SystemOpsSummaryCards health={health} previousHealth={previousHealth} dataAgeState={pollingMeta.state} />

      {error ? (
        <div style={{ border: "1px solid #fecaca", borderRadius: 10, padding: 10, background: "#fef2f2", color: "#991b1b" }}>
          {error}
        </div>
      ) : null}

      <div id="dependency-health">
        <DependencyStatusCards health={health} />
      </div>
      <div id="runtime-services">
        <RuntimeStatusGrid health={health} />
      </div>
      <ReasonCodeEvidenceLinks
        reasonCodes={Array.isArray(health?.reasonCodes) ? health.reasonCodes : []}
        health={health}
        latestPreflight={selectedRun}
        onOpenTimelineFilter={(filter) => {
          setTimelineFilter(filter);
          onOpenRelatedPanel("#runtime-timeline");
        }}
        onOpenRelatedPanel={onOpenRelatedPanel}
      />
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
      <div id="preflight-execution">
        <PreflightRunPanel latest={selectedRun} running={running} runError={runError} onRun={() => void runPreflight()} />
      </div>
      {freshness ? (
        <article id="preflight-freshness" style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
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
      <div id="runtime-timeline">
        <RuntimeTimelinePanel
          events={timelineRows}
          newItemIds={timelineNewItemIds}
          loading={timelineLoading}
          error={timelineError}
          pollingLabel={`15s${livePolling.paused ? " (paused)" : ""}`}
          filter={timelineFilter}
          onClearFilter={() => setTimelineFilter(null)}
        />
      </div>
      <small style={{ color: "#6b7280" }}>
        Stage B note: SSE/WebSocket timeline streaming is intentionally deferred; Step 81 uses polling-first timeline updates.
      </small>
    </section>
  );
}

