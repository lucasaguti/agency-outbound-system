/* eslint-disable no-console */
const path = require("node:path");
const {
  createContext,
  req,
  unwrap,
  login,
  runCheck,
  writeJson,
  finalize
} = require("./step37-runtime-utils");

const OPERATOR_EMAIL = process.env.STEP37_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP37_OPERATOR_PASSWORD ?? "OperatorPass123!";

const ctx = createContext("weekly-report-smoke");

function startOfIsoWeek(date = new Date()) {
  const d = new Date(date);
  const day = d.getUTCDay();
  const diff = (day + 6) % 7;
  d.setUTCDate(d.getUTCDate() - diff);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

async function main() {
  const authPath = path.join(ctx.artifactDir, "auth.json");
  const reportPath = path.join(ctx.artifactDir, "weekly-report.json");
  const timelinePath = path.join(ctx.artifactDir, "weekly-report-timeline.json");
  const healthPath = path.join(ctx.artifactDir, "health.json");

  let operatorToken = null;
  let selectedClientId = null;
  let generatedReportId = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME-REPORT-001",
      area: "reports",
      requirement: "Operator login works for weekly report runtime validation",
      severity: "Critical",
      serviceTargets: ["api", "auth"],
      evidenceFiles: [authPath],
      failureReasonCode: "operator_login_failed",
      recommendedAction: "Verify operator credentials and auth service availability."
    },
    async () => {
      operatorToken = await login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD);
      writeJson(authPath, { principalType: "operator", email: OPERATOR_EMAIL, tokenReceived: Boolean(operatorToken) });
      return { status: "passed", summary: "operator login succeeded", evidenceFiles: [authPath] };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME-REPORT-002",
      area: "reports",
      requirement: "Weekly report async path can be executed end-to-end",
      severity: "Critical",
      serviceTargets: ["api", "worker", "scheduler"],
      evidenceFiles: [reportPath, timelinePath],
      failureReasonCode: "weekly_report_path_failed",
      recommendedAction: "Check queue workers, report generation locks, and weekly report runtime events."
    },
    async () => {
      if (!operatorToken) {
        throw new Error("operator token unavailable");
      }

      const campaignsRes = await req("/campaigns", { token: operatorToken });
      const campaigns = unwrap(campaignsRes, "list campaigns");
      if (!Array.isArray(campaigns) || campaigns.length === 0) {
        throw new Error("no campaigns available for weekly report smoke");
      }

      const campaign = campaigns.find((row) => typeof row?.clientId === "string") ?? campaigns[0];
      selectedClientId = campaign?.clientId;
      if (typeof selectedClientId !== "string" || selectedClientId.length === 0) {
        throw new Error("selected campaign missing clientId");
      }

      const reportRes = await req("/reports/generate", {
        method: "POST",
        token: operatorToken,
        body: {
          clientId: selectedClientId,
          scope: "CLIENT",
          anchorDate: startOfIsoWeek(),
          timezone: "UTC"
        }
      });
      const report = unwrap(reportRes, "generate weekly report");
      generatedReportId = report?.id;
      if (typeof generatedReportId !== "string") {
        throw new Error("generated weekly report missing id");
      }
      writeJson(reportPath, { requestId: reportRes.requestId, report });

      const timelineRes = await req(
        `/event-ledger/timeline?entityType=weekly_report&entityId=${encodeURIComponent(generatedReportId)}&limit=100`,
        { token: operatorToken }
      );
      const timeline = unwrap(timelineRes, "weekly report timeline");
      writeJson(timelinePath, { requestId: timelineRes.requestId, timeline });
      if (!Array.isArray(timeline) || timeline.length === 0) {
        throw new Error("weekly report timeline empty");
      }

      const hasGeneratedEvent = timeline.some((entry) => entry?.eventType === "reports.weekly_report_generated");
      if (!hasGeneratedEvent) {
        throw new Error("weekly report generated evidence missing from timeline");
      }

      return {
        status: "passed",
        summary: `weekly report generated (${generatedReportId})`,
        evidenceFiles: [reportPath, timelinePath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME-REPORT-003",
      area: "queues",
      requirement: "Unified health exposes weekly report queue/runtime truth",
      severity: "Critical",
      serviceTargets: ["api", "worker", "scheduler"],
      evidenceFiles: [healthPath],
      failureReasonCode: "weekly_report_health_missing",
      recommendedAction: "Verify Step 34/36 health integration for weekly report async path."
    },
    async () => {
      const healthRes = await req("/health", { token: operatorToken ?? undefined });
      const healthData = unwrap(healthRes, "unified health");
      writeJson(healthPath, { requestId: healthRes.requestId, data: healthData });

      if (!healthData?.weeklyReports || typeof healthData.weeklyReports !== "object") {
        throw new Error("weeklyReports section missing from unified health");
      }
      if (typeof healthData.weeklyReports.queueDepth !== "number") {
        throw new Error("weeklyReports.queueDepth missing");
      }

      return {
        status: "passed",
        summary: `weekly queue depth=${healthData.weeklyReports.queueDepth}`,
        evidenceFiles: [healthPath]
      };
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step37-runtime-weekly-report-smoke:failed", error);
  process.exitCode = 1;
});

