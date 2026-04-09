"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { resolveSystemOpsPollingPolicy, type LiveMode } from "@/lib/observability/polling-policy";

export type SystemOpsPollingStateInput = {
  healthStatus: string | null;
  latestPreflightStatus: string | null;
};

export type UseSystemOpsLivePollingInput = {
  initialLiveMode?: LiveMode;
  state: SystemOpsPollingStateInput;
  refresh: () => Promise<void>;
};

export type UseSystemOpsLivePollingResult = {
  liveMode: LiveMode;
  setLiveMode: (mode: LiveMode) => void;
  running: boolean;
  paused: boolean;
  pauseReason: string | null;
  refreshState: "active" | "paused" | "backoff";
  cadenceLabel: string;
  intervalMs: number | null;
  consecutiveFailures: number;
  backoffTier: 0 | 1 | 2;
  policyReason: string;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  manualRefresh: () => Promise<void>;
};

function getVisibilityState(): DocumentVisibilityState | "unknown" {
  if (typeof document === "undefined") {
    return "unknown";
  }
  return document.visibilityState;
}

export function useSystemOpsLivePolling(input: UseSystemOpsLivePollingInput): UseSystemOpsLivePollingResult {
  const pathname = usePathname();
  const onSystemRoute = pathname?.includes("/system") ?? false;

  const [liveMode, setLiveMode] = useState<LiveMode>(input.initialLiveMode ?? "auto");
  const [visibilityState, setVisibilityState] = useState<DocumentVisibilityState | "unknown">(getVisibilityState());
  const [running, setRunning] = useState(false);
  const [consecutiveFailures, setConsecutiveFailures] = useState(0);
  const [lastAttemptAt, setLastAttemptAt] = useState<string | null>(null);
  const [lastSuccessAt, setLastSuccessAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const timerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const policy = useMemo(
    () =>
      resolveSystemOpsPollingPolicy({
        liveMode,
        visibilityState,
        onSystemRoute,
        consecutiveFailures,
        healthStatus: input.state.healthStatus,
        latestPreflightStatus: input.state.latestPreflightStatus
      }),
    [consecutiveFailures, input.state.healthStatus, input.state.latestPreflightStatus, liveMode, onSystemRoute, visibilityState]
  );

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const runRefresh = useCallback(async () => {
    if (running) return;
    setRunning(true);
    setLastAttemptAt(new Date().toISOString());
    try {
      await input.refresh();
      if (!mountedRef.current) return;
      setConsecutiveFailures(0);
      setLastError(null);
      setLastSuccessAt(new Date().toISOString());
    } catch (error) {
      if (!mountedRef.current) return;
      setConsecutiveFailures((value) => value + 1);
      setLastError(error instanceof Error ? error.message : "refresh failed");
    } finally {
      if (mountedRef.current) {
        setRunning(false);
      }
    }
  }, [input, running]);

  const manualRefresh = useCallback(async () => {
    await runRefresh();
  }, [runRefresh]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVisibilityChange = () => {
      setVisibilityState(document.visibilityState);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    clearTimer();
    if (policy.paused || policy.intervalMs === null) {
      return;
    }

    timerRef.current = window.setTimeout(() => {
      void runRefresh();
    }, policy.intervalMs);

    return () => {
      clearTimer();
    };
  }, [clearTimer, policy.intervalMs, policy.paused, runRefresh, lastSuccessAt, consecutiveFailures, liveMode, onSystemRoute, visibilityState]);

  return {
    liveMode,
    setLiveMode,
    running,
    paused: policy.paused,
    pauseReason: policy.pauseReason,
    refreshState: policy.refreshState,
    cadenceLabel: policy.cadenceLabel,
    intervalMs: policy.intervalMs,
    consecutiveFailures,
    backoffTier: policy.backoffTier,
    policyReason: policy.policyReason,
    lastAttemptAt,
    lastSuccessAt,
    lastError,
    manualRefresh
  };
}

