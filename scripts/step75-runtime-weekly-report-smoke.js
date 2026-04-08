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
const { assertObjectStorageHealthy } = require("./runtime/object-storage-smoke");

const OPERATOR_EMAIL = process.env.STEP75_OPERATOR_EMAIL ?? process.env.STEP72_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP75_OPERATOR_PASSWORD ?? process.env.STEP72_OPERATOR_PASSWORD ?? "OperatorPass123!";
const CLIENT_EMAIL = process.env.STEP75_CLIENT_EMAIL ?? process.env.STEP73_CLIENT_EMAIL ?? "client-user@agencyos.local";
const CLIENT_PASSWORD = process.env.STEP75_CLIENT_PASSWORD ?? process.env.STEP73_CLIENT_PASSWORD ?? "ClientPass123!";
const WEEKLY_TOKEN = String(process.env.WEEKLY_REPORT_INTERNAL_TOKEN ?? "").trim();

const ctx = createContext("step75-runtime-weekly-report-smoke");

function decodePayload(token) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length < 2 || !parts[1]) return null;
  try {
    const normalized = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
    return JSON.parse(Buffer.from(padded, "base64").toString("utf8"));
  } catch {
    return null;
  }
}

function startOfIsoWeek(date = new Date()) {
  const d = new Date(date);
  const day = d.getUTCDay();
  const diff = (day + 6) % 7;
  d.setUTCDate(d.getUTCDate() - diff);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

function hasRuntimeCompletionEvents(entries) {
  const events = Array.isArray(entries) ? entries.map((row) => String(row?.eventType ?? "")) : [];
  return {
    hasStarted: events.includes("reports.weekly_report.started"),
    hasCompleted: events.includes("reports.weekly_report.completed"),
    hasDuplicateSkipped: events.includes("reports.weekly_report.duplicate_skipped")
  };
}

async function main() {
  const authPath = path.join(ctx.artifactDir, "auth.json");
  const storagePath = path.join(ctx.artifactDir, "object-storage-health.json");
  const asyncPath = path.join(ctx.artifactDir, "weekly-report-async.json");
  const runtimeTimelinePath = path.join(ctx.artifactDir, "weekly-report-runtime-timeline.json");
  const reportTimelinePath = path.join(ctx.artifactDir, "weekly-report-entity-timeline.json");
  const artifactPath = path.join(ctx.artifactDir, "weekly-report-artifact-retrieval.json");
  const clientViewPath = path.join(ctx.artifactDir, "client-report-visibility.json");

  let operatorToken = null;
  let clientToken = null;
  let targetClientId = null;
  let generatedReportId = null;
  let correlationId = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME75-AUTH-001",
      area: "auth",
      requirement: "Operator/client auth sessions available for report runtime and client-visibility checks",
      severity: "Critical",
      serviceTargets: ["auth", "reports"],
      evidenceFiles: [authPath],
      failureReasonCode: "report_auth_bootstrap_failed",
      recommendedAction: "Restore runtime auth seed users and credentials before report persistence validation."
    },
    async () => {
      [operatorToken, clientToken] = await Promise.all([
        login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD),
        login("client", CLIENT_EMAIL, CLIENT_PASSWORD)
      ]);

      const clientClaims = decodePayload(clientToken);
      const claimsClientId =
        typeof clientClaims?.clientId === "string"
          ? clientClaims.clientId
          : typeof clientClaims?.tenantId === "string"
            ? clientClaims.tenantId
            : null;

      if (claimsClientId) {
        targetClientId = claimsClientId;
      } else {
        const campaignsRes = await req("/campaigns", { token: operatorToken });
        const campaigns = unwrap(campaignsRes, "campaign list for fallback client selection");
        const campaign = Array.isArray(campaigns) ? campaigns.find((row) => typeof row?.clientId === "string") ?? campaigns[0] : null;
        targetClientId = campaign?.clientId ?? null;
      }

      if (typeof targetClientId !== "string" || targetClientId.length === 0) {
        throw new Error("unable to resolve target clientId for weekly report runtime smoke");
      }

      writeJson(authPath, {
        operatorEmail: OPERATOR_EMAIL,
        clientEmail: CLIENT_EMAIL,
        operatorTokenReceived: Boolean(operatorToken),
        clientTokenReceived: Boolean(clientToken),
        targetClientId,
        weeklyTokenPresent: Boolean(WEEKLY_TOKEN)
      });

      return {
        status: "passed",
        summary: `auth ready for target client ${targetClientId}`,
        evidenceFiles: [authPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME75-STORAGE-001",
      area: "object_storage",
      requirement: "Object storage dependency is reachable and not flagged unreachable in health reason codes",
      severity: "Critical",
      serviceTargets: ["object_storage", "system_ops"],
      evidenceFiles: [storagePath],
      failureReasonCode: "object_storage_unreachable",
      recommendedAction: "Restore S3 endpoint/bucket reachability before claiming weekly report artifact readiness."
    },
    async () => {
      const systemHealthRes = await req("/system/health", { token: operatorToken });
      const systemHealth = unwrap(systemHealthRes, "/system/health for object storage check");
      const storage = assertObjectStorageHealthy(systemHealth);
      writeJson(storagePath, {
        requestId: systemHealthRes.requestId,
        ...storage
      });
      return {
        status: "passed",
        summary: `object storage healthy (${String(storage.objectStorage.details ?? "ok")})`,
        evidenceFiles: [storagePath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME75-REPORT-001",
      area: "reports_async",
      requirement: "Weekly report async worker callback path records runtime events and yields a persisted report id",
      severity: "Critical",
      serviceTargets: ["reports", "scheduler", "worker", "event_ledger"],
      evidenceFiles: [asyncPath, runtimeTimelinePath, reportTimelinePath],
      failureReasonCode: "weekly_report_async_incomplete",
      recommendedAction: "Freeze scheduled report claims and restore queue-worker processing for weekly reports."
    },
    async () => {
      if (!WEEKLY_TOKEN) {
        throw new Error("WEEKLY_REPORT_INTERNAL_TOKEN missing for async callback proof");
      }
      correlationId = `step75-weekly-runtime-${Date.now()}`;
      const anchorDate = startOfIsoWeek();

      const runRes = await req("/reports/internal/weekly/process", {
        method: "POST",
        headers: { "x-weekly-report-token": WEEKLY_TOKEN },
        body: {
          clientId: targetClientId,
          scope: "CLIENT",
          anchorDate,
          timezone: "UTC",
          generationSource: "scheduler",
          correlationId,
          retryAttempt: 0,
          enqueuedAt: new Date().toISOString()
        }
      });
      const report = unwrap(runRes, "internal weekly report process");
      generatedReportId = report?.id ?? null;
      if (typeof generatedReportId !== "string") {
        throw new Error("internal weekly process did not return report id");
      }

      writeJson(asyncPath, {
        requestId: runRes.requestId,
        correlationId,
        reportId: generatedReportId,
        report
      });

      const runtimeTimelineRes = await req(
        `/event-ledger/timeline?entityType=weekly_report_runtime&entityId=${encodeURIComponent(correlationId)}&limit=100`,
        { token: operatorToken }
      );
      const runtimeTimeline = unwrap(runtimeTimelineRes, "weekly_report_runtime timeline");
      const runtimeEvents = hasRuntimeCompletionEvents(runtimeTimeline);
      if (!runtimeEvents.hasStarted) {
        throw new Error("weekly_report_runtime timeline missing reports.weekly_report.started event");
      }
      if (!runtimeEvents.hasCompleted && !runtimeEvents.hasDuplicateSkipped) {
        throw new Error("weekly_report_runtime timeline missing completed/duplicate_skipped terminal event");
      }

      writeJson(runtimeTimelinePath, {
        requestId: runtimeTimelineRes.requestId,
        correlationId,
        runtimeEvents,
        entries: runtimeTimeline
      });

      const reportTimelineRes = await req(
        `/event-ledger/timeline?entityType=weekly_report&entityId=${encodeURIComponent(generatedReportId)}&limit=100`,
        { token: operatorToken }
      );
      const reportTimeline = unwrap(reportTimelineRes, "weekly_report timeline");
      const hasGenerated = Array.isArray(reportTimeline)
        ? reportTimeline.some((entry) => String(entry?.eventType ?? "") === "reports.weekly_report_generated")
        : false;
      if (!hasGenerated) {
        throw new Error("weekly_report timeline missing reports.weekly_report_generated evidence");
      }

      writeJson(reportTimelinePath, {
        requestId: reportTimelineRes.requestId,
        reportId: generatedReportId,
        entries: reportTimeline
      });

      return {
        status: "passed",
        summary: `async weekly flow verified (reportId=${generatedReportId})`,
        evidenceFiles: [asyncPath, runtimeTimelinePath, reportTimelinePath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME75-REPORT-002",
      area: "artifact_persistence",
      requirement: "Report list/detail/export retrieval works and report is visible on client read path",
      severity: "Critical",
      serviceTargets: ["reports", "client_surface"],
      evidenceFiles: [artifactPath, clientViewPath],
      failureReasonCode: "weekly_report_artifact_unreadable",
      recommendedAction: "Restore report persistence/read APIs before enabling weekly-report surface readiness claims."
    },
    async () => {
      if (!generatedReportId) {
        throw new Error("generated report id unavailable for retrieval assertions");
      }

      const detailRes = await req(`/reports/${encodeURIComponent(generatedReportId)}`, { token: operatorToken });
      const detail = unwrap(detailRes, "operator report detail");
      const listRes = await req(`/reports?clientId=${encodeURIComponent(targetClientId)}&limit=50`, { token: operatorToken });
      const list = unwrap(listRes, "operator report list");
      const exportRes = await req(`/reports/${encodeURIComponent(generatedReportId)}/export.csv`, { token: operatorToken });
      const csv = unwrap(exportRes, "operator report export csv");

      if (!Array.isArray(list) || !list.some((row) => row?.id === generatedReportId)) {
        throw new Error("operator report list missing generated report");
      }
      if (!detail || detail.id !== generatedReportId) {
        throw new Error("operator report detail mismatch");
      }
      if (typeof csv?.content !== "string" || !csv.content.includes("reportId") || !csv.content.includes(generatedReportId)) {
        throw new Error("report export CSV retrieval proof missing expected identifiers");
      }

      writeJson(artifactPath, {
        requestIds: {
          detail: detailRes.requestId,
          list: listRes.requestId,
          exportCsv: exportRes.requestId
        },
        reportId: generatedReportId,
        detailSummarySnapshotPresent: Boolean(detail?.summarySnapshot),
        artifactUrl: detail?.artifactUrl ?? null,
        csvFilename: csv?.filename ?? null,
        csvContentLength: typeof csv?.content === "string" ? csv.content.length : null,
        csvContentSnippet: typeof csv?.content === "string" ? csv.content.slice(0, 200) : null
      });

      const clientListRes = await req(`/reports?limit=50`, { token: clientToken });
      const clientList = unwrap(clientListRes, "client report list");
      const clientHasReport = Array.isArray(clientList) && clientList.some((row) => row?.id === generatedReportId);
      if (!clientHasReport) {
        throw new Error("client report list does not surface generated report");
      }

      const clientDetailRes = await req(`/reports/${encodeURIComponent(generatedReportId)}`, { token: clientToken });
      const clientDetail = unwrap(clientDetailRes, "client report detail");
      if (!clientDetail || clientDetail.id !== generatedReportId) {
        throw new Error("client report detail retrieval mismatch");
      }

      writeJson(clientViewPath, {
        requestIds: {
          list: clientListRes.requestId,
          detail: clientDetailRes.requestId
        },
        reportId: generatedReportId,
        clientListCount: Array.isArray(clientList) ? clientList.length : 0,
        clientHasReport,
        clientReportClientId: clientDetail?.clientId ?? null
      });

      return {
        status: "passed",
        summary: `report artifacts retrievable and client-visible (reportId=${generatedReportId})`,
        evidenceFiles: [artifactPath, clientViewPath]
      };
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step75-runtime-weekly-report-smoke:failed", error);
  process.exitCode = 1;
});

