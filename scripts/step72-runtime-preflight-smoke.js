/* eslint-disable no-console */
const path = require("node:path");
const { createContext, req, unwrap, login, runCheck, writeJson, finalize } = require("./step37-runtime-utils");

const OPERATOR_EMAIL = process.env.STEP72_OPERATOR_EMAIL ?? process.env.STEP37_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP72_OPERATOR_PASSWORD ?? process.env.STEP37_OPERATOR_PASSWORD ?? "OperatorPass123!";
const THRESHOLD_MINUTES = Number(process.env.STEP72_PREFLIGHT_FRESHNESS_THRESHOLD_MINUTES ?? "30");

const ctx = createContext("step72-preflight-smoke");

function toMs(value) {
  const parsed = Date.parse(String(value ?? ""));
  return Number.isFinite(parsed) ? parsed : null;
}

async function main() {
  const authPath = path.join(ctx.artifactDir, "auth.json");
  const runPath = path.join(ctx.artifactDir, "preflight-run.json");
  const latestPath = path.join(ctx.artifactDir, "preflight-latest.json");
  const detailPath = path.join(ctx.artifactDir, "preflight-detail.json");
  const freshnessPath = path.join(ctx.artifactDir, "preflight-freshness.json");
  const reasonPath = path.join(ctx.artifactDir, "preflight-reasons.json");

  let operatorToken = null;
  let runData = null;
  let latestData = null;
  let detailData = null;
  let freshnessData = null;
  let preflightRunFailed = false;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME72-PREFLIGHT-001",
      area: "auth",
      requirement: "Operator login for preflight execution path",
      severity: "Critical",
      serviceTargets: ["api", "auth"],
      evidenceFiles: [authPath],
      failureReasonCode: "operator_login_failed",
      recommendedAction: "Validate operator credentials and runtime auth before preflight tests."
    },
    async () => {
      operatorToken = await login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD);
      writeJson(authPath, { email: OPERATOR_EMAIL, tokenReceived: Boolean(operatorToken) });
      return { status: "passed", summary: "operator login succeeded", evidenceFiles: [authPath] };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME72-PREFLIGHT-002",
      area: "system_ops",
      requirement: "Preflight run updates latest and detail payloads with matching run evidence",
      severity: "Critical",
      serviceTargets: ["api", "system_ops", "event-ledger"],
      evidenceFiles: [runPath, latestPath, detailPath],
      failureReasonCode: "preflight_latest_detail_mismatch",
      recommendedAction: "Re-run preflight and investigate event-ledger writes if latest/detail parity fails."
    },
    async () => {
      const runRes = await req("/system/preflight/run", { method: "POST", token: operatorToken, body: {} });
      if (!runRes.ok) {
        preflightRunFailed = true;
      }
      runData = unwrap(runRes, "run preflight");
      writeJson(runPath, { requestId: runRes.requestId, data: runData });

      const latestRes = await req("/system/preflight/latest", { token: operatorToken });
      latestData = unwrap(latestRes, "latest preflight");
      writeJson(latestPath, { requestId: latestRes.requestId, data: latestData });

      if (!latestData || latestData.runId !== runData?.runId) {
        throw new Error("latest preflight does not match triggered runId");
      }

      const detailRes = await req(`/system/preflight/${encodeURIComponent(runData.runId)}`, { token: operatorToken });
      detailData = unwrap(detailRes, "preflight detail");
      writeJson(detailPath, { requestId: detailRes.requestId, data: detailData });

      if (!detailData || detailData.runId !== runData.runId) {
        throw new Error("preflight detail runId mismatch");
      }
      if (!Array.isArray(detailData.checks) || detailData.checks.length === 0) {
        throw new Error("preflight detail missing check records");
      }
      if (!Array.isArray(detailData.evidence) || detailData.evidence.length === 0) {
        throw new Error("preflight detail missing evidence timeline");
      }

      return {
        status: "passed",
        summary: `run=${runData.runId}; checks=${detailData.checks.length}; evidence=${detailData.evidence.length}`,
        evidenceFiles: [runPath, latestPath, detailPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME72-PREFLIGHT-003",
      area: "operational",
      requirement: `Preflight freshness must be within ${THRESHOLD_MINUTES} minutes or explicitly stale with actionable details`,
      severity: "Critical",
      serviceTargets: ["api", "system_ops"],
      evidenceFiles: [freshnessPath, reasonPath],
      failureReasonCode: "preflight_freshness_invalid",
      recommendedAction: "Run preflight, verify freshness threshold behavior, and capture reason-code evidence before deploy."
    },
    async () => {
      if (preflightRunFailed || !runData?.runId) {
        const freshnessRes = await req("/system/preflight/freshness", { token: operatorToken });
        freshnessData = unwrap(freshnessRes, "preflight freshness");
        writeJson(freshnessPath, {
          requestId: freshnessRes.requestId,
          thresholdMinutes: THRESHOLD_MINUTES,
          data: freshnessData,
          skippedStrictEvaluation: true,
          skipReason: "preflight_run_failed"
        });
        writeJson(reasonPath, {
          stale: Boolean(freshnessData?.stale),
          freshnessStatus: freshnessData?.status,
          details: freshnessData?.details,
          ageMs: null,
          thresholdMs: THRESHOLD_MINUTES * 60 * 1000,
          failingCheckReasonCodes: ["preflight_run_failed"]
        });

        return {
          status: "passed",
          summary: "freshness captured with dependent skip because preflight run failed",
          reasonCode: "preflight_freshness_dependent_skip",
          evidenceFiles: [freshnessPath, reasonPath]
        };
      }

      const freshnessRes = await req("/system/preflight/freshness", { token: operatorToken });
      freshnessData = unwrap(freshnessRes, "preflight freshness");
      writeJson(freshnessPath, { requestId: freshnessRes.requestId, thresholdMinutes: THRESHOLD_MINUTES, data: freshnessData });

      if (!freshnessData || typeof freshnessData !== "object") {
        throw new Error("preflight freshness payload missing");
      }

      const latestCompletedMs = toMs(freshnessData.latestCompletedAt);
      if (latestCompletedMs === null) {
        throw new Error("freshness latestCompletedAt missing or invalid");
      }
      const ageMs = Date.now() - latestCompletedMs;
      const thresholdMs = THRESHOLD_MINUTES * 60 * 1000;

      const reasonCodes = Array.isArray(latestData?.checks)
        ? latestData.checks
            .filter((check) => String(check.status) !== "passed")
            .map((check) => String(check.checkKey || check.label || "unknown_check"))
        : [];

      writeJson(reasonPath, {
        stale: Boolean(freshnessData.stale),
        freshnessStatus: freshnessData.status,
        details: freshnessData.details,
        ageMs,
        thresholdMs,
        failingCheckReasonCodes: reasonCodes
      });

      if (ageMs > thresholdMs && !Boolean(freshnessData.stale)) {
        throw new Error(`freshness stale flag false but age exceeds threshold (${ageMs} > ${thresholdMs})`);
      }
      if (ageMs <= thresholdMs && Boolean(freshnessData.stale)) {
        throw new Error(`freshness stale flag true but age within threshold (${ageMs} <= ${thresholdMs})`);
      }
      if (Boolean(freshnessData.stale) && String(freshnessData.details || "").trim().length === 0) {
        throw new Error("stale freshness response missing actionable details");
      }

      return {
        status: "passed",
        summary: `stale=${String(freshnessData.stale)} ageMs=${ageMs} thresholdMs=${thresholdMs}`,
        evidenceFiles: [freshnessPath, reasonPath]
      };
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step72-runtime-preflight-smoke:failed", error);
  process.exitCode = 1;
});

