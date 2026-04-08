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

const ADMIN_EMAIL = process.env.STEP37_ADMIN_EMAIL ?? "admin@agencyos.local";
const ADMIN_PASSWORD = process.env.STEP37_ADMIN_PASSWORD ?? "OperatorPass123!";
const OPERATOR_EMAIL = process.env.STEP37_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP37_OPERATOR_PASSWORD ?? "OperatorPass123!";
const CLIENT_EMAIL = process.env.STEP37_CLIENT_EMAIL ?? "client-user@agencyos.local";
const CLIENT_PASSWORD = process.env.STEP37_CLIENT_PASSWORD ?? "ClientPass123!";

const ctx = createContext("rbac-smoke");

async function main() {
  const authPath = path.join(ctx.artifactDir, "auth.json");
  const matrixPath = path.join(ctx.artifactDir, "rbac-matrix.json");

  let adminToken = null;
  let operatorToken = null;
  let clientToken = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME-RBAC-001",
      area: "rbac",
      requirement: "Admin, operator, and client logins all succeed",
      severity: "Critical",
      serviceTargets: ["auth"],
      evidenceFiles: [authPath],
      failureReasonCode: "rbac_login_failed",
      recommendedAction: "Verify seed credentials and auth provider configuration."
    },
    async () => {
      [adminToken, operatorToken, clientToken] = await Promise.all([
        login("operator", ADMIN_EMAIL, ADMIN_PASSWORD),
        login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD),
        login("client", CLIENT_EMAIL, CLIENT_PASSWORD)
      ]);
      writeJson(authPath, {
        adminEmail: ADMIN_EMAIL,
        operatorEmail: OPERATOR_EMAIL,
        clientEmail: CLIENT_EMAIL,
        tokensIssued: {
          admin: Boolean(adminToken),
          operator: Boolean(operatorToken),
          client: Boolean(clientToken)
        }
      });
      return { status: "passed", summary: "all role logins succeeded", evidenceFiles: [authPath] };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME-RBAC-002",
      area: "rbac",
      requirement: "Operator can run preflight and read health while client is denied",
      severity: "Critical",
      serviceTargets: ["system_ops"],
      evidenceFiles: [matrixPath],
      failureReasonCode: "rbac_policy_mismatch",
      recommendedAction: "Reconcile Step 35 policy: admin+operator allow for system preflight/health, client denied."
    },
    async () => {
      const operatorPreflight = await req("/system/preflight/run", { method: "POST", token: operatorToken, body: {} });
      if (!operatorPreflight.ok) {
        throw new Error(`operator preflight denied (${operatorPreflight.status})`);
      }

      const operatorHealth = await req("/system/health", { token: operatorToken });
      if (!operatorHealth.ok) {
        throw new Error(`operator health denied (${operatorHealth.status})`);
      }

      const clientPreflight = await req("/system/preflight/run", { method: "POST", token: clientToken, body: {} });
      if (clientPreflight.status !== 403) {
        throw new Error(`client preflight expected 403, got ${clientPreflight.status}`);
      }

      const adminControlPlane = await req("/admin/llm-assist/run-preflight", {
        method: "POST",
        token: adminToken,
        body: {}
      });
      if (!adminControlPlane.ok) {
        throw new Error(`admin control-plane preflight denied (${adminControlPlane.status})`);
      }

      const operatorControlPlane = await req("/admin/llm-assist/run-preflight", {
        method: "POST",
        token: operatorToken,
        body: {}
      });
      if (operatorControlPlane.status !== 403) {
        throw new Error(`operator control-plane preflight expected 403, got ${operatorControlPlane.status}`);
      }

      const matrix = {
        operatorPreflightStatus: operatorPreflight.status,
        operatorHealthStatus: operatorHealth.status,
        clientPreflightStatus: clientPreflight.status,
        adminControlPlaneStatus: adminControlPlane.status,
        operatorControlPlaneStatus: operatorControlPlane.status
      };
      writeJson(matrixPath, matrix);

      return {
        status: "passed",
        summary: "live RBAC contract validated",
        evidenceFiles: [matrixPath]
      };
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step37-runtime-rbac-smoke:failed", error);
  process.exitCode = 1;
});

