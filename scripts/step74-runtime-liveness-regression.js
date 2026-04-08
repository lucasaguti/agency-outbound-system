/* eslint-disable no-console */
const path = require("node:path");
const { createContext, req, login, runCheck, writeJson, finalize } = require("./step37-runtime-utils");

const ctx = createContext("step74-runtime-liveness-regression");
const OPERATOR_EMAIL = process.env.STEP74_OPERATOR_EMAIL ?? process.env.STEP72_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP74_OPERATOR_PASSWORD ?? process.env.STEP72_OPERATOR_PASSWORD ?? "OperatorPass123!";

const LLM_QUEUE_MAX_DEPTH = Number(process.env.STEP74_LLM_QUEUE_MAX_DEPTH ?? process.env.LLM_EXECUTION_MAX_QUEUE_DEPTH ?? 1000);
const LLM_QUEUE_WARN_RATIO = Number(process.env.STEP74_LLM_QUEUE_WARN_RATIO ?? 0.9);
const WEEKLY_QUEUE_MAX_DEPTH = Number(process.env.STEP74_WEEKLY_QUEUE_MAX_DEPTH ?? 200);
const WEEKLY_MAX_AGE_MS = Number(process.env.STEP74_WEEKLY_REPORT_MAX_AGE_MS ?? 6 * 60 * 60 * 1000);

function toFinite(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function readRuntimeRecord(health, service) {
  const runtime = health?.runtime?.[service];
  if (runtime && typeof runtime === "object") {
    return {
      status: String(runtime.status ?? "unknown"),
      alive: typeof runtime.alive === "boolean" ? runtime.alive : runtime.status === "ok",
      heartbeatAgeMs: toFinite(runtime.heartbeatAgeMs),
      staleAfterMs: toFinite(runtime.staleAfterMs),
      lastHeartbeatAt: runtime.lastHeartbeatAt ?? null
    };
  }

  const runtimes = health?.runtimes?.[service];
  if (runtimes && typeof runtimes === "object") {
    const status = String(runtimes.status ?? "unknown");
    const lastSeenAt = runtimes.lastSeenAt ?? null;
    const lastSeenMs = lastSeenAt ? new Date(lastSeenAt).getTime() : NaN;
    return {
      status,
      alive: status === "online",
      heartbeatAgeMs: Number.isFinite(lastSeenMs) ? Math.max(0, Date.now() - lastSeenMs) : null,
      staleAfterMs: toFinite(runtimes.staleAfterMs),
      lastHeartbeatAt: lastSeenAt
    };
  }

  return null;
}

async function main() {
  const publicHealthPath = path.join(ctx.artifactDir, "health-public.json");
  const systemHealthPath = path.join(ctx.artifactDir, "health-system.json");
  const heartbeatPath = path.join(ctx.artifactDir, "runtime-heartbeats.json");
  const queuePath = path.join(ctx.artifactDir, "queue-thresholds.json");

  let publicHealth = null;
  let systemHealth = null;
  let operatorToken = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME74-LIVENESS-001",
      area: "runtime_liveness",
      requirement: "Worker and scheduler heartbeats are present and fresh within allowed runtime windows",
      severity: "Critical",
      serviceTargets: ["worker", "scheduler"],
      evidenceFiles: [publicHealthPath, systemHealthPath, heartbeatPath],
      failureReasonCode: "runtime_heartbeat_stale",
      recommendedAction: "Restore worker/scheduler runtime heartbeat updates before trusting queue-based execution."
    },
    async () => {
      const publicRes = await req("/health");
      if (!publicRes.ok) {
        throw new Error(`public /health unreachable (${publicRes.status})`);
      }
      publicHealth = publicRes.json?.data ?? publicRes.json;
      writeJson(publicHealthPath, { requestId: publicRes.requestId, data: publicHealth });

      operatorToken = await login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD);

      const systemRes = await req("/system/health", { token: operatorToken });
      if (!systemRes.ok) {
        throw new Error(`system /system/health unreachable (${systemRes.status})`);
      }
      systemHealth = systemRes.json?.data ?? systemRes.json;
      writeJson(systemHealthPath, { requestId: systemRes.requestId, data: systemHealth });

      const worker = readRuntimeRecord(systemHealth, "worker") ?? readRuntimeRecord(publicHealth, "worker");
      const scheduler = readRuntimeRecord(systemHealth, "scheduler") ?? readRuntimeRecord(publicHealth, "scheduler");
      if (!worker || !scheduler) {
        throw new Error("missing worker/scheduler runtime sections in health payload");
      }

      for (const [name, record] of Object.entries({ worker, scheduler })) {
        if (!record.alive) {
          throw new Error(`${name} heartbeat indicates not alive (status=${record.status})`);
        }
        if (record.heartbeatAgeMs == null || record.staleAfterMs == null) {
          throw new Error(`${name} heartbeat freshness fields missing`);
        }
        if (record.heartbeatAgeMs > record.staleAfterMs) {
          throw new Error(`${name} heartbeat stale (ageMs=${record.heartbeatAgeMs} > staleAfterMs=${record.staleAfterMs})`);
        }
      }

      writeJson(heartbeatPath, { worker, scheduler });

      return {
        status: "passed",
        summary: `workerAgeMs=${worker.heartbeatAgeMs}; schedulerAgeMs=${scheduler.heartbeatAgeMs}`,
        evidenceFiles: [publicHealthPath, systemHealthPath, heartbeatPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME74-LIVENESS-002",
      area: "queues",
      requirement: "Queue backlog remains within policy thresholds and does not report stuck warnings",
      severity: "Critical",
      serviceTargets: ["llm_assist_queue", "weekly_report_queue"],
      evidenceFiles: [queuePath, systemHealthPath],
      failureReasonCode: "queue_backlog_threshold_exceeded",
      recommendedAction: "Pause queue-dependent features and recover worker/scheduler throughput until backlog pressure clears."
    },
    async () => {
      const queueSummary = systemHealth?.queues ?? publicHealth?.queues;
      if (!queueSummary || typeof queueSummary !== "object") {
        return {
          status: "failed",
          reasonCode: "queue_telemetry_unavailable",
          summary: "queue summary missing in health payload",
          evidenceFiles: [queuePath, systemHealthPath]
        };
      }

      const llmDepth = Number(queueSummary.llmAssistQueueDepth ?? 0);
      const weeklyDepth = Number(queueSummary.weeklyReportQueueDepth ?? 0);
      const weeklyAgeMs = toFinite(queueSummary.oldestWeeklyReportJobAgeMs);
      const weeklyAgeStateRaw = String(queueSummary.oldestWeeklyReportJobAgeState ?? "").trim().toLowerCase();
      const weeklyAgeState =
        weeklyAgeStateRaw === "active" ||
        weeklyAgeStateRaw === "stale" ||
        weeklyAgeStateRaw === "unavailable" ||
        weeklyAgeStateRaw === "none"
          ? weeklyAgeStateRaw
          : weeklyDepth === 0
            ? "none"
            : weeklyAgeMs == null
              ? "unavailable"
              : "active";
      const warnings = Array.isArray(queueSummary.stuckQueueWarnings) ? queueSummary.stuckQueueWarnings : [];
      const llmWarnLimit = Math.floor(Math.max(1, LLM_QUEUE_MAX_DEPTH) * Math.max(0, LLM_QUEUE_WARN_RATIO));

      if (llmDepth > llmWarnLimit) {
        return {
          status: "failed",
          reasonCode: "queue_backlog_threshold_exceeded",
          summary: `llm queue depth above threshold (${llmDepth} > ${llmWarnLimit})`,
          evidenceFiles: [queuePath, systemHealthPath]
        };
      }
      if (weeklyDepth > WEEKLY_QUEUE_MAX_DEPTH) {
        return {
          status: "failed",
          reasonCode: "queue_backlog_threshold_exceeded",
          summary: `weekly-report queue depth above threshold (${weeklyDepth} > ${WEEKLY_QUEUE_MAX_DEPTH})`,
          evidenceFiles: [queuePath, systemHealthPath]
        };
      }
      if (weeklyAgeState === "stale") {
        return {
          status: "failed",
          reasonCode: "queue_telemetry_stale",
          summary: "weekly-report oldest backlog age source is stale",
          evidenceFiles: [queuePath, systemHealthPath]
        };
      }
      if (weeklyAgeState === "unavailable") {
        return {
          status: "failed",
          reasonCode: "queue_telemetry_unavailable",
          summary: "weekly-report oldest backlog age source is unavailable",
          evidenceFiles: [queuePath, systemHealthPath]
        };
      }
      if (weeklyDepth > 0 && weeklyAgeState === "none") {
        return {
          status: "failed",
          reasonCode: "queue_telemetry_unavailable",
          summary: "weekly-report oldest backlog age state is none while queue depth is non-zero",
          evidenceFiles: [queuePath, systemHealthPath]
        };
      }
      if (weeklyAgeState === "active" && weeklyAgeMs != null && weeklyAgeMs > WEEKLY_MAX_AGE_MS) {
        return {
          status: "failed",
          reasonCode: "queue_backlog_threshold_exceeded",
          summary: `weekly-report oldest backlog age above threshold (${weeklyAgeMs} > ${WEEKLY_MAX_AGE_MS})`,
          evidenceFiles: [queuePath, systemHealthPath]
        };
      }
      if (warnings.length > 0) {
        return {
          status: "failed",
          reasonCode: "queue_backlog_threshold_exceeded",
          summary: `stuck queue warnings present: ${warnings.join(",")}`,
          evidenceFiles: [queuePath, systemHealthPath]
        };
      }

      writeJson(queuePath, {
        observed: {
          llmAssistQueueDepth: llmDepth,
          weeklyReportQueueDepth: weeklyDepth,
          oldestWeeklyReportJobAgeMs: weeklyAgeMs,
          oldestWeeklyReportJobAgeState: weeklyAgeState,
          stuckQueueWarnings: warnings
        },
        thresholds: {
          llmQueueWarnLimit: llmWarnLimit,
          llmQueueMaxDepth: LLM_QUEUE_MAX_DEPTH,
          llmQueueWarnRatio: LLM_QUEUE_WARN_RATIO,
          weeklyQueueMaxDepth: WEEKLY_QUEUE_MAX_DEPTH,
          weeklyReportMaxAgeMs: WEEKLY_MAX_AGE_MS
        }
      });

      return {
        status: "passed",
        summary: `llmDepth=${llmDepth}; weeklyDepth=${weeklyDepth}; weeklyAgeState=${weeklyAgeState}; weeklyAgeMs=${weeklyAgeMs ?? "null"}`,
        evidenceFiles: [queuePath]
      };
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step74-runtime-liveness-regression:failed", error);
  process.exitCode = 1;
});

