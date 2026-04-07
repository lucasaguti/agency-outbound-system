/* eslint-disable no-console */
const path = require("node:path");
const { createContext, req, unwrap, login, runCheck, writeJson, finalize } = require("./step37-runtime-utils");

const OPERATOR_EMAIL = process.env.STEP74_OPERATOR_EMAIL ?? process.env.STEP72_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP74_OPERATOR_PASSWORD ?? process.env.STEP72_OPERATOR_PASSWORD ?? "OperatorPass123!";

const ctx = createContext("step74-queue-scheduler-regression");

function summarizeQueue(health) {
  return {
    status: health?.queues?.status ?? null,
    llmAssistQueueDepth: health?.queues?.llmAssistQueueDepth ?? null,
    weeklyReportQueueDepth: health?.queues?.weeklyReportQueueDepth ?? null,
    oldestWeeklyReportJobAgeMs: health?.queues?.oldestWeeklyReportJobAgeMs ?? null,
    stuckQueueWarnings: Array.isArray(health?.queues?.stuckQueueWarnings) ? health.queues.stuckQueueWarnings : []
  };
}

function pickChecks(detail) {
  const checks = Array.isArray(detail?.checks) ? detail.checks : [];
  return checks.filter((entry) =>
    ["runtime_worker_last_seen", "runtime_scheduler_last_seen", "weekly_report_async_path", "composer_queue_worker_path"].includes(
      String(entry?.checkKey ?? "")
    )
  );
}

async function main() {
  const authPath = path.join(ctx.artifactDir, "auth.json");
  const beforePath = path.join(ctx.artifactDir, "queue-before.json");
  const afterPath = path.join(ctx.artifactDir, "queue-after.json");
  const movementPath = path.join(ctx.artifactDir, "queue-movement-observations.json");

  let operatorToken = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME74-QUEUE-001",
      area: "auth",
      requirement: "Operator auth succeeds for queue/scheduler observational checks",
      severity: "Critical",
      serviceTargets: ["auth", "system_ops"],
      evidenceFiles: [authPath],
      failureReasonCode: "operator_login_failed",
      recommendedAction: "Restore operator auth before queue/scheduler trust-gate checks."
    },
    async () => {
      operatorToken = await login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD);
      writeJson(authPath, { email: OPERATOR_EMAIL, tokenReceived: Boolean(operatorToken) });
      return { status: "passed", summary: "operator session established", evidenceFiles: [authPath] };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME74-QUEUE-002",
      area: "scheduler_worker",
      requirement: "Preflight run trigger succeeds to support queue/scheduler liveness observation",
      severity: "Critical",
      serviceTargets: ["system_ops", "scheduler", "worker"],
      evidenceFiles: [beforePath, afterPath],
      failureReasonCode: "preflight_trigger_failed",
      recommendedAction: "Restore preflight trigger path and scheduler-worker integration before live queue confidence gates."
    },
    async () => {
      const beforeHealthRes = await req("/system/health", { token: operatorToken });
      const beforeHealth = unwrap(beforeHealthRes, "before /system/health");
      const beforeLatestRes = await req("/system/preflight/latest", { token: operatorToken });
      const beforeLatest = beforeLatestRes.ok ? unwrap(beforeLatestRes, "before /system/preflight/latest") : null;

      writeJson(beforePath, {
        requestIds: {
          health: beforeHealthRes.requestId,
          latest: beforeLatestRes.requestId
        },
        queue: summarizeQueue(beforeHealth),
        latestRunId: beforeLatest?.runId ?? null
      });

      const runRes = await req("/system/preflight/run", { method: "POST", token: operatorToken, body: {} });
      const runDetail = unwrap(runRes, "POST /system/preflight/run");

      const afterLatestRes = await req("/system/preflight/latest", { token: operatorToken });
      const afterLatest = unwrap(afterLatestRes, "after /system/preflight/latest");
      const afterHealthRes = await req("/system/health", { token: operatorToken });
      const afterHealth = unwrap(afterHealthRes, "after /system/health");

      writeJson(afterPath, {
        requestIds: {
          run: runRes.requestId,
          latest: afterLatestRes.requestId,
          health: afterHealthRes.requestId
        },
        triggeredRunId: runDetail?.runId ?? null,
        latestRunId: afterLatest?.runId ?? null,
        queue: summarizeQueue(afterHealth)
      });

      return {
        status: "passed",
        summary: `triggeredRunId=${String(runDetail?.runId ?? "n/a")}; latestRunId=${String(afterLatest?.runId ?? "n/a")}`,
        evidenceFiles: [beforePath, afterPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME74-QUEUE-003",
      area: "scheduler_worker",
      requirement: "Queue movement and worker drain indicators are captured observationally",
      severity: "Warning",
      serviceTargets: ["scheduler", "worker", "queues"],
      evidenceFiles: [movementPath, beforePath, afterPath],
      failureReasonCode: "queue_movement_observation_inconclusive",
      recommendedAction: "Use fixture-backed enqueue/drain probes if observational signals remain inconclusive."
    },
    async () => {
      const before = require("./step37-runtime-utils").readJson(beforePath, {});
      const after = require("./step37-runtime-utils").readJson(afterPath, {});

      const detailRes = await req(`/system/preflight/${encodeURIComponent(String(after.latestRunId ?? ""))}`, { token: operatorToken });
      const latestDetail = detailRes.ok ? unwrap(detailRes, "latest preflight detail") : null;

      const observations = {
        beforeLatestRunId: before.latestRunId ?? null,
        afterLatestRunId: after.latestRunId ?? null,
        latestRunAdvanced: Boolean(after.latestRunId) && String(before.latestRunId ?? "") !== String(after.latestRunId),
        beforeQueue: before.queue ?? null,
        afterQueue: after.queue ?? null,
        sampledChecks: pickChecks(latestDetail)
      };

      const hasSignals =
        observations.latestRunAdvanced ||
        observations.sampledChecks.length > 0 ||
        observations.beforeQueue?.llmAssistQueueDepth !== observations.afterQueue?.llmAssistQueueDepth ||
        observations.beforeQueue?.weeklyReportQueueDepth !== observations.afterQueue?.weeklyReportQueueDepth;

      writeJson(movementPath, observations);

      if (!hasSignals) {
        return {
          status: "warning",
          summary: "queue movement signals were inconclusive in observational mode",
          reasonCode: "queue_movement_observation_inconclusive",
          evidenceFiles: [movementPath]
        };
      }

      return {
        status: "passed",
        summary: "observational queue movement signals captured",
        evidenceFiles: [movementPath]
      };
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step74-queue-scheduler-regression:failed", error);
  process.exitCode = 1;
});

