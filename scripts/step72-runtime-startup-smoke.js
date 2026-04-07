/* eslint-disable no-console */
const path = require("node:path");
const { createContext, req, unwrap, login, runCheck, blockedCheck, writeJson, finalize } = require("./step37-runtime-utils");

const OPERATOR_EMAIL = process.env.STEP72_OPERATOR_EMAIL ?? process.env.STEP37_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP72_OPERATOR_PASSWORD ?? process.env.STEP37_OPERATOR_PASSWORD ?? "OperatorPass123!";

const ctx = createContext("step72-startup-smoke");

async function main() {
  const publicHealthPath = path.join(ctx.artifactDir, "health-public.json");
  const systemHealthPath = path.join(ctx.artifactDir, "health-system.json");
  const startupSummaryPath = path.join(ctx.artifactDir, "bootstrap-summary.json");

  let publicHealth = null;
  let systemHealth = null;
  let operatorToken = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME72-BOOTSTRAP-001",
      area: "startup",
      requirement: "Public and system health endpoints are reachable",
      severity: "Critical",
      serviceTargets: ["api", "system_ops"],
      evidenceFiles: [publicHealthPath, systemHealthPath],
      failureReasonCode: "bootstrap_health_unreachable",
      recommendedAction: "Confirm API boot and system-operations module readiness before validating dependencies."
    },
    async () => {
      const healthRes = await req("/health");
      publicHealth = unwrap(healthRes, "public health");
      writeJson(publicHealthPath, { requestId: healthRes.requestId, data: publicHealth });

      operatorToken = await login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD);
      const systemHealthRes = await req("/system/health", { token: operatorToken });
      systemHealth = unwrap(systemHealthRes, "system health");
      writeJson(systemHealthPath, { requestId: systemHealthRes.requestId, data: systemHealth });

      return {
        status: "passed",
        summary: `public=${String(publicHealth?.status ?? "unknown")}; system=${String(systemHealth?.status ?? "unknown")}`,
        evidenceFiles: [publicHealthPath, systemHealthPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME72-BOOTSTRAP-002",
      area: "dependencies",
      requirement: "DB, Redis, and object storage reachability is explicit and parity-safe",
      severity: "Critical",
      serviceTargets: ["db", "redis", "object-storage"],
      evidenceFiles: [publicHealthPath, systemHealthPath, startupSummaryPath],
      failureReasonCode: "dependency_reachability_missing",
      recommendedAction: "Restore dependency connectivity and verify degraded states surface explicit reason codes."
    },
    async () => {
      const publicDeps = publicHealth?.dependencies ?? {};
      const systemDeps = systemHealth?.dependencies ?? {};

      for (const key of ["database", "redis", "objectStorage"]) {
        if (!systemDeps[key]) {
          throw new Error(`missing dependency section for ${key} in /system/health`);
        }
      }

      const anyDegraded = ["database", "redis", "objectStorage"].some((key) => !Boolean(systemDeps[key]?.ok));
      if (anyDegraded && (!Array.isArray(systemHealth?.reasonCodes) || systemHealth.reasonCodes.length === 0)) {
        throw new Error("degraded dependency state missing reasonCodes on /system/health");
      }

      writeJson(startupSummaryPath, {
        publicHealth: {
          status: publicHealth?.status ?? null,
          service: publicHealth?.service ?? null,
          checkedAt: publicHealth?.checkedAt ?? null,
          readiness: publicHealth?.readiness ?? null
        },
        dependencies: {
          database: { system: systemDeps.database },
          redis: { system: systemDeps.redis },
          objectStorage: { system: systemDeps.objectStorage }
        },
        reasonCodes: systemHealth?.reasonCodes ?? []
      });

      return {
        status: "passed",
        summary: anyDegraded ? "dependency degradation surfaced with reason codes" : "all core dependencies reachable",
        evidenceFiles: [startupSummaryPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME72-BOOTSTRAP-003",
      area: "runtime_liveness",
      requirement: "Worker and scheduler liveness is represented with truthful statuses",
      severity: "Critical",
      serviceTargets: ["worker", "scheduler"],
      evidenceFiles: [publicHealthPath, systemHealthPath],
      failureReasonCode: "runtime_liveness_parity_mismatch",
      recommendedAction: "Restore worker/scheduler runtime heartbeat flow before enabling live operations."
    },
    async () => {
      const publicRuntime = publicHealth?.runtime ?? publicHealth?.runtimes ?? {};
      const systemRuntime = systemHealth?.runtime ?? systemHealth?.runtimes ?? {};

      if (publicRuntime?.worker || publicRuntime?.scheduler) {
        throw new Error("public /health should not expose worker/scheduler runtime internals");
      }

      for (const key of ["worker", "scheduler"]) {
        if (!systemRuntime[key]) {
          throw new Error(`missing runtime section for ${key} in /system/health`);
        }
      }

      return {
        status: "passed",
        summary: `worker=${systemRuntime.worker.status}; scheduler=${systemRuntime.scheduler.status}`,
        evidenceFiles: [publicHealthPath, systemHealthPath]
      };
    }
  );

  const sendgridConfigured = Boolean(process.env.SENDGRID_API_KEY && process.env.SENDGRID_API_KEY.trim().length > 0);
  if (!sendgridConfigured) {
    blockedCheck(
      ctx,
      {
        checkId: "RUNTIME72-BOOTSTRAP-004",
        area: "alerts",
        requirement: "SendGrid readiness presence validation when enabled",
        severity: "Warning",
        serviceTargets: ["sendgrid"]
      },
      "sendgrid_not_enabled",
      "SENDGRID_API_KEY not configured; readiness presence check skipped.",
      "Set SENDGRID_API_KEY to enable SendGrid presence assertions in runtime bootstrap tests."
    );
  }

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step72-runtime-startup-smoke:failed", error);
  process.exitCode = 1;
});

