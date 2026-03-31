/* eslint-disable no-console */
const path = require("node:path");
const {
  createContext,
  req,
  unwrap,
  login,
  runCheck,
  blockedCheck,
  writeJson,
  finalize
} = require("./step37-runtime-utils");

const OPERATOR_EMAIL = process.env.STEP37_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP37_OPERATOR_PASSWORD ?? "OperatorPass123!";

const ctx = createContext("preflight-smoke");

async function main() {
  const authPath = path.join(ctx.artifactDir, "auth.json");
  const preflightRunPath = path.join(ctx.artifactDir, "preflight-run.json");
  const preflightLatestPath = path.join(ctx.artifactDir, "preflight-latest.json");
  const healthPath = path.join(ctx.artifactDir, "health.json");

  let operatorToken = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME-AUTH-001",
      area: "auth",
      requirement: "Operator login works in live runtime",
      severity: "Critical",
      serviceTargets: ["api", "auth"],
      evidenceFiles: [authPath],
      failureReasonCode: "operator_login_failed",
      recommendedAction: "Verify operator credentials and auth service configuration."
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
      checkId: "RUNTIME-SYSOPS-001",
      area: "system_ops",
      requirement: "Operator can execute system preflight",
      severity: "Critical",
      serviceTargets: ["api", "system_ops"],
      evidenceFiles: [preflightRunPath, preflightLatestPath],
      failureReasonCode: "preflight_execution_failed",
      recommendedAction: "Verify system-operations RBAC and preflight runtime dependencies."
    },
    async () => {
      if (!operatorToken) {
        throw new Error("operator token unavailable from auth check");
      }

      const runRes = await req("/system/preflight/run", { method: "POST", token: operatorToken, body: {} });
      const runData = unwrap(runRes, "run preflight");
      writeJson(preflightRunPath, { requestId: runRes.requestId, data: runData });

      const latestRes = await req("/system/preflight/latest", { token: operatorToken });
      const latestData = unwrap(latestRes, "latest preflight");
      writeJson(preflightLatestPath, { requestId: latestRes.requestId, data: latestData });

      if (latestData?.runId !== runData?.runId) {
        throw new Error("latest preflight runId mismatch after execution");
      }

      return {
        status: "passed",
        summary: `preflight executed (${runData?.status ?? "unknown"})`,
        evidenceFiles: [preflightRunPath, preflightLatestPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME-HEALTH-001",
      area: "system_ops",
      requirement: "Unified health reflects preflight freshness and summary dimensions",
      severity: "Critical",
      serviceTargets: ["api", "health"],
      evidenceFiles: [healthPath],
      failureReasonCode: "health_truth_missing",
      recommendedAction: "Verify Step 36 health contract and preflight freshness integration."
    },
    async () => {
      const healthRes = await req("/health", { token: operatorToken ?? undefined });
      const healthData = unwrap(healthRes, "unified health");
      writeJson(healthPath, { requestId: healthRes.requestId, data: healthData });

      const summary = healthData?.summary;
      if (!summary || typeof summary !== "object") {
        throw new Error("health summary missing");
      }
      for (const key of ["dependencies", "runtime", "queues", "operational"]) {
        if (typeof summary[key] !== "string") {
          throw new Error(`health summary missing ${key}`);
        }
      }
      if (!healthData?.operational?.preflightFreshness) {
        throw new Error("preflight freshness missing from operational health");
      }

      return {
        status: "passed",
        summary: `health status=${healthData?.status ?? "unknown"}`,
        evidenceFiles: [healthPath]
      };
    }
  );

  const webhookTokenConfigured = Boolean(
    process.env.SENDGRID_PARSE_WEBHOOK_TOKEN && process.env.SENDGRID_PARSE_WEBHOOK_TOKEN.trim().length > 0
  );
  if (!webhookTokenConfigured) {
    blockedCheck(
      ctx,
      {
        checkId: "RUNTIME-WEBHOOK-001",
        area: "webhooks",
        requirement: "Webhook acceptance path validated",
        severity: "Warning",
        serviceTargets: ["sendgrid", "webhook"]
      },
      "webhook_credentials_missing",
      "Webhook runtime check skipped: SENDGRID_PARSE_WEBHOOK_TOKEN not configured.",
      "Set SendGrid webhook token to enable webhook trust smoke."
    );
  }

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step37-runtime-preflight-smoke:failed", error);
  process.exitCode = 1;
});

