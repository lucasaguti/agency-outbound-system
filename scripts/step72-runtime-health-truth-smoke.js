/* eslint-disable no-console */
const path = require("node:path");
const { createContext, req, unwrap, login, runCheck, writeJson, finalize } = require("./step37-runtime-utils");

const OPERATOR_EMAIL = process.env.STEP72_OPERATOR_EMAIL ?? process.env.STEP37_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP72_OPERATOR_PASSWORD ?? process.env.STEP37_OPERATOR_PASSWORD ?? "OperatorPass123!";

const ctx = createContext("step72-health-truth-smoke");

async function main() {
  const authPath = path.join(ctx.artifactDir, "auth.json");
  const publicHealthPath = path.join(ctx.artifactDir, "health-public.json");
  const systemHealthPath = path.join(ctx.artifactDir, "health-system.json");
  const parityPath = path.join(ctx.artifactDir, "health-parity.json");

  let operatorToken = null;
  let publicHealth = null;
  let systemHealth = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME72-HEALTH-001",
      area: "auth",
      requirement: "Operator login for health parity validation",
      severity: "Critical",
      serviceTargets: ["api", "auth"],
      evidenceFiles: [authPath],
      failureReasonCode: "operator_login_failed",
      recommendedAction: "Validate operator credentials and auth configuration before runtime parity checks."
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
      checkId: "RUNTIME72-HEALTH-002",
      area: "system_ops",
      requirement: "Public /health exposes minimal liveness while /system/health remains operator-protected and structured",
      severity: "Critical",
      serviceTargets: ["api", "system_ops"],
      evidenceFiles: [publicHealthPath, systemHealthPath],
      failureReasonCode: "health_endpoints_unreachable",
      recommendedAction: "Restore health endpoints and confirm system-operations controller routing."
    },
    async () => {
      const publicRes = await req("/health");
      publicHealth = unwrap(publicRes, "public health");
      writeJson(publicHealthPath, { requestId: publicRes.requestId, data: publicHealth });

      const systemRes = await req("/system/health", { token: operatorToken });
      systemHealth = unwrap(systemRes, "system health");
      writeJson(systemHealthPath, { requestId: systemRes.requestId, data: systemHealth });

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
      checkId: "RUNTIME72-HEALTH-003",
      area: "system_ops",
      requirement: "Split health contract holds: /health is minimal and /system/health carries full runtime/dependency/operational truth",
      severity: "Critical",
      serviceTargets: ["api", "system_ops", "db", "redis", "object-storage"],
      evidenceFiles: [parityPath],
      failureReasonCode: "health_parity_mismatch",
      recommendedAction: "Freeze deploy and resolve parity mismatch before enabling live traffic."
    },
    async () => {
      const checks = {
        publicHasStatus: typeof publicHealth?.status === "string",
        publicHasService: typeof publicHealth?.service === "string",
        publicHasCheckedAt: typeof publicHealth?.checkedAt === "string",
        publicHasReadiness: typeof publicHealth?.readiness === "object" && publicHealth?.readiness !== null,
        publicOmitsDependencies: typeof publicHealth?.dependencies === "undefined",
        publicOmitsRuntime: typeof publicHealth?.runtime === "undefined",
        publicOmitsReasons: typeof publicHealth?.reasonCodes === "undefined",
        systemHasSummary: typeof systemHealth?.summary === "object" && systemHealth?.summary !== null,
        systemHasDependencies: typeof systemHealth?.dependencies === "object" && systemHealth?.dependencies !== null,
        systemHasRuntime: typeof systemHealth?.runtime === "object" && systemHealth?.runtime !== null,
        systemHasReasons: Array.isArray(systemHealth?.reasonCodes)
      };

      for (const key of ["database", "redis", "objectStorage"]) {
        const publicDep = publicHealth?.dependencies?.[key];
        const systemDep = systemHealth?.dependencies?.[key];
        if (!publicDep || !systemDep) {
          throw new Error(`dependency ${key} missing in one health endpoint`);
        }
        if (Boolean(publicDep.ok) !== Boolean(systemDep.ok)) {
          throw new Error(`dependency ${key} parity mismatch (public=${Boolean(publicDep.ok)} system=${Boolean(systemDep.ok)})`);
        }
      }

      if (Object.values(checks).some((value) => value === false)) {
        writeJson(parityPath, { checks, publicHealth, systemHealth });
        throw new Error("split health contract checks failed");
      }

      writeJson(parityPath, {
        checks
      });

      return {
        status: "passed",
        summary: "split public/system health contract verified",
        evidenceFiles: [parityPath]
      };
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step72-runtime-health-truth-smoke:failed", error);
  process.exitCode = 1;
});

