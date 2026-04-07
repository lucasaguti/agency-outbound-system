/* eslint-disable no-console */
const path = require("node:path");
const { createContext, req, unwrap, login, runCheck, writeJson, finalize } = require("./step37-runtime-utils");
const { assertObjectStorageHealthy } = require("./runtime/object-storage-smoke");

const OPERATOR_EMAIL = process.env.STEP75_OPERATOR_EMAIL ?? process.env.STEP72_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP75_OPERATOR_PASSWORD ?? process.env.STEP72_OPERATOR_PASSWORD ?? "OperatorPass123!";
const WEEKLY_TOKEN = String(process.env.WEEKLY_REPORT_INTERNAL_TOKEN ?? "").trim();

const ctx = createContext("step75-weekly-report-replay-smoke");

function startOfIsoWeek(date = new Date()) {
  const d = new Date(date);
  const day = d.getUTCDay();
  const diff = (day + 6) % 7;
  d.setUTCDate(d.getUTCDate() - diff - 7);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

function terminalRuntimeEvent(entries) {
  const events = Array.isArray(entries) ? entries.map((row) => String(row?.eventType ?? "")) : [];
  return {
    hasCompleted: events.includes("reports.weekly_report.completed"),
    hasDuplicateSkipped: events.includes("reports.weekly_report.duplicate_skipped")
  };
}

async function main() {
  const authPath = path.join(ctx.artifactDir, "auth.json");
  const replayPath = path.join(ctx.artifactDir, "weekly-report-replay.json");
  const runtimeEventsPath = path.join(ctx.artifactDir, "weekly-report-replay-runtime-events.json");
  const artifactPath = path.join(ctx.artifactDir, "weekly-report-replay-artifacts.json");

  let operatorToken = null;
  let targetClientId = null;
  let reportId = null;
  let correlationOne = null;
  let correlationTwo = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME75-REPLAY-001",
      area: "reports_replay",
      requirement: "Replay/regeneration returns a stable persisted report id and records runtime event evidence",
      severity: "Critical",
      serviceTargets: ["reports", "scheduler", "worker", "event_ledger"],
      evidenceFiles: [authPath, replayPath, runtimeEventsPath],
      failureReasonCode: "weekly_report_replay_failed",
      recommendedAction: "Disable replay claims and restore weekly runtime event flow before rollout."
    },
    async () => {
      if (!WEEKLY_TOKEN) {
        throw new Error("WEEKLY_REPORT_INTERNAL_TOKEN missing for replay callback proof");
      }

      operatorToken = await login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD);

      const campaignsRes = await req("/campaigns", { token: operatorToken });
      const campaigns = unwrap(campaignsRes, "campaign list for replay client selection");
      const campaign = Array.isArray(campaigns) ? campaigns.find((row) => typeof row?.clientId === "string") ?? campaigns[0] : null;
      targetClientId = campaign?.clientId ?? null;
      if (typeof targetClientId !== "string" || targetClientId.length === 0) {
        throw new Error("unable to select clientId for replay smoke");
      }

      writeJson(authPath, {
        operatorEmail: OPERATOR_EMAIL,
        operatorTokenReceived: Boolean(operatorToken),
        targetClientId,
        weeklyTokenPresent: Boolean(WEEKLY_TOKEN)
      });

      const anchorDate = startOfIsoWeek();
      correlationOne = `step75-replay-${Date.now()}-a`;
      correlationTwo = `step75-replay-${Date.now()}-b`;

      const firstRes = await req("/reports/internal/weekly/process", {
        method: "POST",
        headers: { "x-weekly-report-token": WEEKLY_TOKEN },
        body: {
          clientId: targetClientId,
          scope: "CLIENT",
          anchorDate,
          timezone: "UTC",
          generationSource: "replay",
          correlationId: correlationOne,
          retryAttempt: 0,
          enqueuedAt: new Date().toISOString()
        }
      });
      const first = unwrap(firstRes, "first replay generation");

      const secondRes = await req("/reports/internal/weekly/process", {
        method: "POST",
        headers: { "x-weekly-report-token": WEEKLY_TOKEN },
        body: {
          clientId: targetClientId,
          scope: "CLIENT",
          anchorDate,
          timezone: "UTC",
          generationSource: "replay",
          correlationId: correlationTwo,
          retryAttempt: 0,
          enqueuedAt: new Date().toISOString()
        }
      });
      const second = unwrap(secondRes, "second replay generation");

      if (typeof first?.id !== "string" || typeof second?.id !== "string") {
        throw new Error("replay generation missing report id");
      }
      if (first.id !== second.id) {
        throw new Error(`replay path did not return stable persisted id (${first.id} != ${second.id})`);
      }
      reportId = first.id;

      writeJson(replayPath, {
        requestIds: {
          first: firstRes.requestId,
          second: secondRes.requestId
        },
        anchorDate,
        correlationIds: [correlationOne, correlationTwo],
        firstReportId: first.id,
        secondReportId: second.id,
        stableReportId: reportId
      });

      const runtimeOneRes = await req(
        `/event-ledger/timeline?entityType=weekly_report_runtime&entityId=${encodeURIComponent(correlationOne)}&limit=100`,
        { token: operatorToken }
      );
      const runtimeTwoRes = await req(
        `/event-ledger/timeline?entityType=weekly_report_runtime&entityId=${encodeURIComponent(correlationTwo)}&limit=100`,
        { token: operatorToken }
      );
      const runtimeOne = unwrap(runtimeOneRes, "runtime events correlation one");
      const runtimeTwo = unwrap(runtimeTwoRes, "runtime events correlation two");

      const terminalOne = terminalRuntimeEvent(runtimeOne);
      const terminalTwo = terminalRuntimeEvent(runtimeTwo);
      if (!terminalOne.hasCompleted && !terminalOne.hasDuplicateSkipped) {
        throw new Error("first replay correlation missing completed/duplicate_skipped terminal event");
      }
      if (!terminalTwo.hasCompleted && !terminalTwo.hasDuplicateSkipped) {
        throw new Error("second replay correlation missing completed/duplicate_skipped terminal event");
      }

      writeJson(runtimeEventsPath, {
        requestIds: {
          one: runtimeOneRes.requestId,
          two: runtimeTwoRes.requestId
        },
        correlationOne,
        correlationTwo,
        terminalOne,
        terminalTwo,
        eventsOne: runtimeOne,
        eventsTwo: runtimeTwo
      });

      return {
        status: "passed",
        summary: `replay stable report id verified (${reportId})`,
        evidenceFiles: [authPath, replayPath, runtimeEventsPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME75-REPLAY-002",
      area: "artifact_persistence",
      requirement: "Replayed report artifacts remain retrievable and object storage remains healthy",
      severity: "Critical",
      serviceTargets: ["reports", "object_storage", "system_ops"],
      evidenceFiles: [artifactPath],
      failureReasonCode: "weekly_report_replay_artifact_unreadable",
      recommendedAction: "Block replay rollout and restore storage/report retrieval semantics before continuing."
    },
    async () => {
      if (!reportId) {
        throw new Error("report id unavailable for replay retrieval checks");
      }

      const detailRes = await req(`/reports/${encodeURIComponent(reportId)}`, { token: operatorToken });
      const detail = unwrap(detailRes, "replay report detail");
      const exportRes = await req(`/reports/${encodeURIComponent(reportId)}/export.csv`, { token: operatorToken });
      const csv = unwrap(exportRes, "replay report export csv");
      const healthRes = await req("/system/health", { token: operatorToken });
      const health = unwrap(healthRes, "replay object storage health");
      const storage = assertObjectStorageHealthy(health);

      if (!detail || detail.id !== reportId) {
        throw new Error("replay report detail mismatch");
      }
      if (typeof csv?.content !== "string" || !csv.content.includes(reportId)) {
        throw new Error("replay CSV export missing report identifier");
      }

      writeJson(artifactPath, {
        requestIds: {
          detail: detailRes.requestId,
          exportCsv: exportRes.requestId,
          health: healthRes.requestId
        },
        reportId,
        artifactUrl: detail?.artifactUrl ?? null,
        summarySnapshotPresent: Boolean(detail?.summarySnapshot),
        csvFilename: csv?.filename ?? null,
        csvContentLength: typeof csv?.content === "string" ? csv.content.length : null,
        storage
      });

      return {
        status: "passed",
        summary: `replay artifacts retrievable with healthy storage (${reportId})`,
        evidenceFiles: [artifactPath]
      };
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step75-weekly-report-replay-smoke:failed", error);
  process.exitCode = 1;
});

