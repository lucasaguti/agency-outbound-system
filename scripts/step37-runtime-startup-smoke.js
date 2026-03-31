/* eslint-disable no-console */
const path = require("node:path");
const {
  createContext,
  req,
  runCheck,
  blockedCheck,
  readJson,
  writeJson,
  finalize
} = require("./step37-runtime-utils");

const ctx = createContext("startup-smoke");

async function main() {
  const healthPath = path.join(ctx.artifactDir, "health.json");

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME-STARTUP-001",
      area: "startup",
      requirement: "API health endpoint reachable",
      severity: "Critical",
      serviceTargets: ["api"],
      evidenceFiles: [healthPath],
      failureReasonCode: "api_unavailable",
      recommendedAction: "Start API service and verify API_BASE points at active environment."
    },
    async () => {
      const res = await req("/health");
      if (!res.ok) {
        throw new Error(`health endpoint unavailable (${res.status})`);
      }
      writeJson(healthPath, res.json ?? { raw: res.text });
      return {
        status: "passed",
        summary: "health endpoint reachable",
        evidenceFiles: [healthPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME-DEPENDENCY-001",
      area: "dependencies",
      requirement: "DB/Redis/object storage are represented in unified health",
      severity: "Critical",
      serviceTargets: ["api", "db", "redis", "object-storage"],
      evidenceFiles: [healthPath],
      failureReasonCode: "dependency_contract_missing",
      recommendedAction: "Verify unified health contract from Step 36 and dependency checks wiring."
    },
    async () => {
      const payload = readJson(healthPath);
      const data = payload?.data ?? payload;
      if (!data?.dependencies?.database || !data?.dependencies?.redis || !data?.dependencies?.objectStorage) {
        throw new Error("dependency sections missing in health payload");
      }
      return { status: "passed", summary: "dependency health fields present", evidenceFiles: [healthPath] };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME-LIVENESS-001",
      area: "runtime_liveness",
      requirement: "Worker and scheduler liveness are represented in unified health",
      severity: "Critical",
      serviceTargets: ["worker", "scheduler"],
      evidenceFiles: [healthPath],
      failureReasonCode: "runtime_liveness_missing",
      recommendedAction: "Start worker/scheduler and confirm heartbeat events are flowing."
    },
    async () => {
      const payload = readJson(healthPath);
      const data = payload?.data ?? payload;
      if (!data?.runtime?.worker || !data?.runtime?.scheduler) {
        throw new Error("runtime worker/scheduler sections missing in health payload");
      }
      return {
        status: "passed",
        summary: `worker=${data.runtime.worker.status}; scheduler=${data.runtime.scheduler.status}`,
        evidenceFiles: [healthPath]
      };
    }
  );

  const sendgridConfigured = Boolean(process.env.SENDGRID_API_KEY && process.env.SENDGRID_API_KEY.trim().length > 0);
  if (!sendgridConfigured) {
    blockedCheck(
      ctx,
      {
        checkId: "RUNTIME-ALERTS-001",
        area: "alerts",
        requirement: "Alert channel readiness validated",
        severity: "Warning",
        serviceTargets: ["sendgrid"]
      },
      "alerts_credentials_missing",
      "Alert channel readiness skipped in local run: SENDGRID_API_KEY not provided.",
      "Set SENDGRID_API_KEY to enable alert readiness validation in runtime smoke."
    );
  }

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step37-runtime-startup-smoke:failed", error);
  process.exitCode = 1;
});

