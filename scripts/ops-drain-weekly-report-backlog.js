/* eslint-disable no-console */
const path = require("node:path");
const { setTimeout: sleep } = require("node:timers/promises");
const { createContext, req, unwrap, login, runCheck, writeJson, finalize } = require("./step37-runtime-utils");

const ctx = createContext("ops-weekly-report-backlog-drain");

const OPERATOR_EMAIL = process.env.STEP74_OPERATOR_EMAIL ?? process.env.STEP72_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP74_OPERATOR_PASSWORD ?? process.env.STEP72_OPERATOR_PASSWORD ?? "OperatorPass123!";

const WEEKLY_QUEUE_MAX_DEPTH = Number(process.env.STEP74_WEEKLY_QUEUE_MAX_DEPTH ?? 200);
const WEEKLY_MAX_AGE_MS = Number(process.env.STEP74_WEEKLY_REPORT_MAX_AGE_MS ?? 6 * 60 * 60 * 1000);
const LLM_QUEUE_MAX_DEPTH = Number(process.env.STEP74_LLM_QUEUE_MAX_DEPTH ?? process.env.LLM_EXECUTION_MAX_QUEUE_DEPTH ?? 1000);
const LLM_QUEUE_WARN_RATIO = Number(process.env.STEP74_LLM_QUEUE_WARN_RATIO ?? 0.9);

const DRAIN_TIMEOUT_MS = Number(process.env.STEP74_DRAIN_TIMEOUT_MS ?? 20 * 60 * 1000);
const POLL_INTERVAL_MS = Number(process.env.STEP74_DRAIN_POLL_INTERVAL_MS ?? 30 * 1000);

function queueThresholds() {
  const llmWarnLimit = Math.floor(Math.max(1, LLM_QUEUE_MAX_DEPTH) * Math.max(0, LLM_QUEUE_WARN_RATIO));
  return {
    llmWarnLimit,
    weeklyQueueMaxDepth: WEEKLY_QUEUE_MAX_DEPTH,
    weeklyReportMaxAgeMs: WEEKLY_MAX_AGE_MS
  };
}

function summarizeQueue(health) {
  const queues = health?.queues ?? {};
  return {
    status: queues.status ?? null,
    llmAssistQueueDepth: Number(queues.llmAssistQueueDepth ?? 0),
    weeklyReportQueueDepth: Number(queues.weeklyReportQueueDepth ?? 0),
    oldestWeeklyReportJobAgeMs: Number.isFinite(Number(queues.oldestWeeklyReportJobAgeMs))
      ? Number(queues.oldestWeeklyReportJobAgeMs)
      : null,
    oldestWeeklyReportJobAgeState: queues.oldestWeeklyReportJobAgeState ?? null,
    stuckQueueWarnings: Array.isArray(queues.stuckQueueWarnings) ? queues.stuckQueueWarnings : []
  };
}

function evaluate(summary, thresholds) {
  const failures = [];
  if (summary.llmAssistQueueDepth > thresholds.llmWarnLimit) {
    failures.push(`llm queue depth above threshold (${summary.llmAssistQueueDepth} > ${thresholds.llmWarnLimit})`);
  }
  if (summary.weeklyReportQueueDepth > thresholds.weeklyQueueMaxDepth) {
    failures.push(
      `weekly-report queue depth above threshold (${summary.weeklyReportQueueDepth} > ${thresholds.weeklyQueueMaxDepth})`
    );
  }
  if (summary.oldestWeeklyReportJobAgeMs != null && summary.oldestWeeklyReportJobAgeMs > thresholds.weeklyReportMaxAgeMs) {
    failures.push(
      `weekly-report oldest backlog age above threshold (${summary.oldestWeeklyReportJobAgeMs} > ${thresholds.weeklyReportMaxAgeMs})`
    );
  }
  if (summary.oldestWeeklyReportJobAgeState === "stale" || summary.oldestWeeklyReportJobAgeState === "unavailable") {
    failures.push(`weekly-report backlog age source is ${summary.oldestWeeklyReportJobAgeState}`);
  }
  if (summary.stuckQueueWarnings.length > 0) {
    failures.push(`stuck queue warnings present: ${summary.stuckQueueWarnings.join(",")}`);
  }
  return {
    ok: failures.length === 0,
    failures
  };
}

async function fetchSystemHealth(operatorToken) {
  const systemRes = await req("/system/health", { token: operatorToken });
  const health = unwrap(systemRes, "GET /system/health");
  return {
    requestId: systemRes.requestId,
    queue: summarizeQueue(health)
  };
}

async function triggerPreflight(operatorToken) {
  const runRes = await req("/system/preflight/run", { method: "POST", token: operatorToken, body: {} });
  const runDetail = unwrap(runRes, "POST /system/preflight/run");
  return {
    requestId: runRes.requestId,
    runId: runDetail?.runId ?? null,
    status: runDetail?.status ?? null
  };
}

async function main() {
  const authPath = path.join(ctx.artifactDir, "auth.json");
  const timelinePath = path.join(ctx.artifactDir, "drain-timeline.json");
  const finalPath = path.join(ctx.artifactDir, "drain-final-state.json");

  let operatorToken = null;

  await runCheck(
    ctx,
    {
      checkId: "OPS74-DRAIN-001",
      area: "queues",
      requirement: "Weekly-report backlog is drained to Step 74 policy-compliant queue depth and age",
      severity: "Critical",
      serviceTargets: ["scheduler", "worker", "system_ops", "weekly_report_queue"],
      evidenceFiles: [authPath, timelinePath, finalPath],
      failureReasonCode: "queue_backlog_threshold_exceeded",
      recommendedAction: "Increase worker throughput, restore scheduler cadence, and repeat drain loop until queue age/depth policy passes."
    },
    async () => {
      operatorToken = await login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD);
      writeJson(authPath, { email: OPERATOR_EMAIL, tokenReceived: Boolean(operatorToken) });

      const thresholds = queueThresholds();
      const startedAt = Date.now();
      const timeline = [];
      let attempt = 0;

      while (Date.now() - startedAt <= DRAIN_TIMEOUT_MS) {
        attempt += 1;

        const preflight = await triggerPreflight(operatorToken);
        const sample = await fetchSystemHealth(operatorToken);
        const decision = evaluate(sample.queue, thresholds);

        timeline.push({
          at: new Date().toISOString(),
          attempt,
          preflight,
          queue: sample.queue,
          decision
        });

        if (decision.ok) {
          writeJson(timelinePath, {
            startedAt: new Date(startedAt).toISOString(),
            finishedAt: new Date().toISOString(),
            pollIntervalMs: POLL_INTERVAL_MS,
            timeoutMs: DRAIN_TIMEOUT_MS,
            thresholds,
            attempts: timeline
          });
          writeJson(finalPath, {
            requestId: sample.requestId,
            queue: sample.queue,
            thresholds
          });
          return {
            status: "passed",
            summary: `drained after ${attempt} attempts; weeklyDepth=${sample.queue.weeklyReportQueueDepth}; weeklyAgeMs=${sample.queue.oldestWeeklyReportJobAgeMs ?? "null"}`,
            evidenceFiles: [authPath, timelinePath, finalPath]
          };
        }

        await sleep(POLL_INTERVAL_MS);
      }

      const latest = timeline[timeline.length - 1] ?? null;
      writeJson(timelinePath, {
        startedAt: new Date(startedAt).toISOString(),
        finishedAt: new Date().toISOString(),
        pollIntervalMs: POLL_INTERVAL_MS,
        timeoutMs: DRAIN_TIMEOUT_MS,
        thresholds,
        attempts: timeline
      });
      writeJson(finalPath, {
        timedOut: true,
        latest
      });

      const failureSummary = latest?.decision?.failures?.join("; ") ?? "no queue telemetry captured before timeout";
      throw new Error(`drain timeout exceeded (${DRAIN_TIMEOUT_MS}ms): ${failureSummary}`);
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("ops-drain-weekly-report-backlog:failed", error);
  process.exitCode = 1;
});

