/* eslint-disable no-console */
const path = require("node:path");
const { createContext, req, unwrap, runCheck, blockedCheck, writeJson, finalize } = require("./step37-runtime-utils");

const ctx = createContext("step72-startup-smoke");

async function main() {
  const publicHealthPath = path.join(ctx.artifactDir, "health-public.json");
  const systemHealthPath = path.join(ctx.artifactDir, "health-system.json");
  const startupSummaryPath = path.join(ctx.artifactDir, "bootstrap-summary.json");

  let publicHealth = null;
  let systemHealth = null;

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

      const systemHealthRes = await req("/system/health");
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
        if (!publicDeps[key] || !systemDeps[key]) {
          throw new Error(`missing dependency section for ${key}`);
        }
      }

      for (const key of ["database", "redis", "objectStorage"]) {
        const publicOk = Boolean(publicDeps[key]?.ok);
        const systemOk = Boolean(systemDeps[key]?.ok);
        if (publicOk !== systemOk) {
          throw new Error(`dependency parity mismatch for ${key}: public=${publicOk} system=${systemOk}`);
        }
      }

      const anyDegraded = ["database", "redis", "objectStorage"].some((key) => !Boolean(publicDeps[key]?.ok));
      if (anyDegraded && (!Array.isArray(publicHealth?.reasonCodes) || publicHealth.reasonCodes.length === 0)) {
        throw new Error("degraded dependency state missing reasonCodes on /health");
      }

      writeJson(startupSummaryPath, {
        dependencies: {
          database: { public: publicDeps.database, system: systemDeps.database },
          redis: { public: publicDeps.redis, system: systemDeps.redis },
          objectStorage: { public: publicDeps.objectStorage, system: systemDeps.objectStorage }
        },
        reasonCodes: publicHealth?.reasonCodes ?? []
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

      for (const key of ["worker", "scheduler"]) {
        if (!publicRuntime[key] || !systemRuntime[key]) {
          throw new Error(`missing runtime section for ${key}`);
        }
        const publicStatus = String(publicRuntime[key]?.status ?? "unknown");
        const systemStatus = String(systemRuntime[key]?.status ?? "unknown");
        if (publicStatus !== systemStatus) {
          throw new Error(`runtime parity mismatch for ${key}: public=${publicStatus} system=${systemStatus}`);
        }
      }

      return {
        status: "passed",
        summary: `worker=${publicRuntime.worker.status}; scheduler=${publicRuntime.scheduler.status}`,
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

