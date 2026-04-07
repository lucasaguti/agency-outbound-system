/* eslint-disable no-console */
const path = require("node:path");
const { createContext, req, unwrap, login, runCheck, writeJson, finalize } = require("./step37-runtime-utils");

const OPERATOR_EMAIL = process.env.STEP72_OPERATOR_EMAIL ?? process.env.STEP37_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP72_OPERATOR_PASSWORD ?? process.env.STEP37_OPERATOR_PASSWORD ?? "OperatorPass123!";

const ctx = createContext("step72-health-truth-smoke");

function checkReasonParity(publicHealth, systemHealth) {
  const a = Array.isArray(publicHealth?.reasonCodes) ? publicHealth.reasonCodes : [];
  const b = Array.isArray(systemHealth?.reasonCodes) ? systemHealth.reasonCodes : [];
  const setA = new Set(a);
  const setB = new Set(b);
  for (const code of setA) {
    if (!setB.has(code)) return false;
  }
  for (const code of setB) {
    if (!setA.has(code)) return false;
  }
  return true;
}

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
      requirement: "Public /health and /system/health are both reachable and structured",
      severity: "Critical",
      serviceTargets: ["api", "system_ops"],
      evidenceFiles: [publicHealthPath, systemHealthPath],
      failureReasonCode: "health_endpoints_unreachable",
      recommendedAction: "Restore health endpoints and confirm system-operations controller routing."
    },
    async () => {
      const publicRes = await req("/health", { token: operatorToken ?? undefined });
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
      requirement: "Health status, dependency states, and reason codes remain parity-safe between endpoints",
      severity: "Critical",
      serviceTargets: ["api", "system_ops", "db", "redis", "object-storage"],
      evidenceFiles: [parityPath],
      failureReasonCode: "health_parity_mismatch",
      recommendedAction: "Freeze deploy and resolve parity mismatch before enabling live traffic."
    },
    async () => {
      const checks = {
        statusParity: String(publicHealth?.status ?? "unknown") === String(systemHealth?.status ?? "unknown"),
        summaryParity:
          String(publicHealth?.summary?.dependencies ?? "unknown") === String(systemHealth?.summary?.dependencies ?? "unknown") &&
          String(publicHealth?.summary?.runtime ?? "unknown") === String(systemHealth?.summary?.runtime ?? "unknown") &&
          String(publicHealth?.summary?.operational ?? "unknown") === String(systemHealth?.summary?.operational ?? "unknown"),
        reasonParity: checkReasonParity(publicHealth, systemHealth)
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

      if (!checks.statusParity || !checks.summaryParity || !checks.reasonParity) {
        writeJson(parityPath, { checks, publicReasonCodes: publicHealth?.reasonCodes ?? [], systemReasonCodes: systemHealth?.reasonCodes ?? [] });
        throw new Error("health parity checks failed for status/summary/reasonCodes");
      }

      writeJson(parityPath, {
        checks,
        publicReasonCodes: publicHealth?.reasonCodes ?? [],
        systemReasonCodes: systemHealth?.reasonCodes ?? []
      });

      return {
        status: "passed",
        summary: "public and system health parity verified",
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

