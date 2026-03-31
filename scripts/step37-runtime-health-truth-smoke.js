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

const ctx = createContext("health-truth-smoke");

async function main() {
  const healthPath = path.join(ctx.artifactDir, "health.json");
  const preflightPath = path.join(ctx.artifactDir, "preflight-freshness.json");
  const timelinePath = path.join(ctx.artifactDir, "timeline.json");

  let operatorToken = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME-HEALTH-TRUTH-001",
      area: "auth",
      requirement: "Operator login for health truth validation",
      severity: "Critical",
      serviceTargets: ["api", "auth"],
      failureReasonCode: "operator_login_failed",
      recommendedAction: "Verify STEP37 operator credentials."
    },
    async () => {
      operatorToken = await login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD);
      return { status: "passed", summary: "operator login succeeded" };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME-HEALTH-TRUTH-002",
      area: "system_ops",
      requirement: "Unified health exposes summary, reason codes, runtime and operational dimensions",
      severity: "Critical",
      serviceTargets: ["api", "health"],
      evidenceFiles: [healthPath],
      failureReasonCode: "unified_health_contract_missing",
      recommendedAction: "Verify Step 36 contract fields on /health."
    },
    async () => {
      const healthRes = await req("/health", { token: operatorToken ?? undefined });
      const health = unwrap(healthRes, "unified health");
      writeJson(healthPath, { requestId: healthRes.requestId, data: health });

      if (!health?.summary) throw new Error("summary missing");
      for (const key of ["dependencies", "runtime", "queues", "operational"]) {
        if (typeof health.summary[key] !== "string") {
          throw new Error(`summary.${key} missing`);
        }
      }
      if (!Array.isArray(health?.reasonCodes)) {
        throw new Error("reasonCodes missing");
      }
      if (!health?.runtime?.worker || !health?.runtime?.scheduler) {
        throw new Error("runtime worker/scheduler missing");
      }

      return {
        status: "passed",
        summary: `health status=${health?.status ?? "unknown"}`,
        evidenceFiles: [healthPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME-HEALTH-TRUTH-003",
      area: "system_ops",
      requirement: "Preflight freshness and timeline visibility are observable",
      severity: "Critical",
      serviceTargets: ["api", "event-ledger"],
      evidenceFiles: [preflightPath, timelinePath],
      failureReasonCode: "operational_observability_missing",
      recommendedAction: "Verify preflight event writes and event-ledger timeline query behavior."
    },
    async () => {
      const preflightRes = await req("/system/preflight/freshness", { token: operatorToken ?? undefined });
      const preflight = unwrap(preflightRes, "preflight freshness");
      writeJson(preflightPath, { requestId: preflightRes.requestId, data: preflight });

      const timelineRes = await req("/event-ledger/timeline?entityType=system_preflight_run&limit=10", {
        token: operatorToken ?? undefined
      });
      const timeline = unwrap(timelineRes, "preflight timeline");
      writeJson(timelinePath, { requestId: timelineRes.requestId, data: timeline });

      if (!Array.isArray(timeline)) {
        throw new Error("timeline response is not an array");
      }

      return {
        status: "passed",
        summary: `preflight stale=${String(preflight?.stale)}; timelineCount=${timeline.length}`,
        evidenceFiles: [preflightPath, timelinePath]
      };
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step37-runtime-health-truth-smoke:failed", error);
  process.exitCode = 1;
});

