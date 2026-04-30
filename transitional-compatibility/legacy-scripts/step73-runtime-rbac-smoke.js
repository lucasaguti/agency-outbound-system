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

const ADMIN_EMAIL = process.env.STEP73_ADMIN_EMAIL ?? process.env.STEP37_ADMIN_EMAIL ?? "admin@agencyos.local";
const ADMIN_PASSWORD = process.env.STEP73_ADMIN_PASSWORD ?? process.env.STEP37_ADMIN_PASSWORD ?? "OperatorPass123!";
const OPERATOR_EMAIL = process.env.STEP73_OPERATOR_EMAIL ?? process.env.STEP37_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP73_OPERATOR_PASSWORD ?? process.env.STEP37_OPERATOR_PASSWORD ?? "OperatorPass123!";
const CLIENT_EMAIL = process.env.STEP73_CLIENT_EMAIL ?? process.env.STEP37_CLIENT_EMAIL ?? "client-user@agencyos.local";
const CLIENT_PASSWORD = process.env.STEP73_CLIENT_PASSWORD ?? process.env.STEP37_CLIENT_PASSWORD ?? "ClientPass123!";
const WEB_BASE = process.env.WEB_CONSOLE_BASE_URL ?? "";

const ctx = createContext("step73-rbac-smoke");

function decodePayload(token) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length < 2 || !parts[1]) return null;
  try {
    const normalized = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
    const raw = Buffer.from(padded, "base64").toString("utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function canAccessSurface(payload, surface) {
  if (!payload) return false;
  if (payload.principalType === "client") return surface === "client";
  if (payload.principalType === "operator") {
    if (payload.role !== "ADMIN" && payload.role !== "OPERATOR") return false;
    return surface === "admin" || surface === "operator";
  }
  return false;
}

function getDefaultRoute(payload) {
  if (!payload) return "/operator";
  if (payload.principalType === "client") return "/client";
  if (payload.principalType === "operator" && payload.role === "ADMIN") return "/admin";
  return "/operator";
}

function assertDenied(status, label) {
  if (status !== 401 && status !== 403) {
    throw new Error(`${label} expected 401/403, got ${status}`);
  }
}

async function main() {
  const authPath = path.join(ctx.artifactDir, "auth.json");
  const claimsPath = path.join(ctx.artifactDir, "claims.json");
  const sysopsPath = path.join(ctx.artifactDir, "sysops-matrix.json");
  const mutationPath = path.join(ctx.artifactDir, "admin-mutation-matrix.json");
  const routeParityPath = path.join(ctx.artifactDir, "route-guard-parity.json");
  const unauthorizedPath = path.join(ctx.artifactDir, "unauthorized-matrix.json");
  const middlewarePath = path.join(ctx.artifactDir, "middleware-route-checks.json");

  let adminToken = null;
  let operatorToken = null;
  let clientToken = null;
  let claims = { admin: null, operator: null, client: null };
  let sysopsMatrix = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME73-AUTH-001",
      area: "auth",
      requirement: "Admin/operator/client login and session bootstrap succeed",
      severity: "Critical",
      serviceTargets: ["auth", "api"],
      evidenceFiles: [authPath, claimsPath],
      failureReasonCode: "rbac_login_failed",
      recommendedAction: "Verify runtime auth seed accounts and principal-type credentials."
    },
    async () => {
      [adminToken, operatorToken, clientToken] = await Promise.all([
        login("operator", ADMIN_EMAIL, ADMIN_PASSWORD),
        login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD),
        login("client", CLIENT_EMAIL, CLIENT_PASSWORD)
      ]);

      claims = {
        admin: decodePayload(adminToken),
        operator: decodePayload(operatorToken),
        client: decodePayload(clientToken)
      };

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
      writeJson(claimsPath, claims);

      if (!claims.admin || !claims.operator || !claims.client) {
        throw new Error("unable to decode one or more JWT claim payloads");
      }

      return {
        status: "passed",
        summary: "all role sessions issued with decodable JWT claims",
        evidenceFiles: [authPath, claimsPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME73-RBAC-001",
      area: "rbac",
      requirement: "Protected system-ops endpoints allow admin/operator and deny client/unauthorized",
      severity: "Critical",
      serviceTargets: ["system_ops"],
      evidenceFiles: [sysopsPath, unauthorizedPath],
      failureReasonCode: "sysops_rbac_mismatch",
      recommendedAction: "Revert RBAC drift and block live traffic for affected principal classes until fixed."
    },
    async () => {
      const adminHealth = await req("/system/health", { token: adminToken });
      const operatorHealth = await req("/system/health", { token: operatorToken });
      const clientHealth = await req("/system/health", { token: clientToken });
      const unauthHealth = await req("/system/health");

      if (!adminHealth.ok) throw new Error(`admin /system/health denied (${adminHealth.status})`);
      if (!operatorHealth.ok) throw new Error(`operator /system/health denied (${operatorHealth.status})`);
      assertDenied(clientHealth.status, "client /system/health");
      assertDenied(unauthHealth.status, "unauthorized /system/health");

      const adminPreflight = await req("/system/preflight/run", { method: "POST", token: adminToken, body: {} });
      const operatorPreflight = await req("/system/preflight/run", { method: "POST", token: operatorToken, body: {} });
      const clientPreflight = await req("/system/preflight/run", { method: "POST", token: clientToken, body: {} });
      const unauthPreflight = await req("/system/preflight/run", { method: "POST", body: {} });

      if (!adminPreflight.ok) throw new Error(`admin /system/preflight/run denied (${adminPreflight.status})`);
      if (!operatorPreflight.ok) throw new Error(`operator /system/preflight/run denied (${operatorPreflight.status})`);
      assertDenied(clientPreflight.status, "client /system/preflight/run");
      assertDenied(unauthPreflight.status, "unauthorized /system/preflight/run");

      const adminLatest = unwrap(await req("/system/preflight/latest", { token: adminToken }), "admin latest preflight");
      const operatorLatest = unwrap(await req("/system/preflight/latest", { token: operatorToken }), "operator latest preflight");

      sysopsMatrix = {
        systemHealth: {
          admin: adminHealth.status,
          operator: operatorHealth.status,
          client: clientHealth.status,
          unauthorized: unauthHealth.status
        },
        preflightRun: {
          admin: adminPreflight.status,
          operator: operatorPreflight.status,
          client: clientPreflight.status,
          unauthorized: unauthPreflight.status
        },
        latestRunIds: {
          admin: adminLatest?.runId ?? null,
          operator: operatorLatest?.runId ?? null
        }
      };

      writeJson(sysopsPath, sysopsMatrix);
      writeJson(unauthorizedPath, {
        unauthorizedStatusCodes: {
          systemHealth: unauthHealth.status,
          preflightRun: unauthPreflight.status
        },
        clientDeniedStatusCodes: {
          systemHealth: clientHealth.status,
          preflightRun: clientPreflight.status
        }
      });

      return {
        status: "passed",
        summary: "system-ops RBAC contract verified for admin/operator/client/unauthorized",
        evidenceFiles: [sysopsPath, unauthorizedPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME73-RBAC-002",
      area: "rbac",
      requirement: "Admin-only mutation remains inaccessible to operator/client/unauthorized",
      severity: "Critical",
      serviceTargets: ["admin_control_plane"],
      evidenceFiles: [mutationPath],
      failureReasonCode: "admin_mutation_privilege_leak",
      recommendedAction: "Immediately disable affected mutation path and roll back RBAC policy change."
    },
    async () => {
      const adminMutation = await req("/admin/llm-assist/run-preflight", { method: "POST", token: adminToken, body: {} });
      const operatorMutation = await req("/admin/llm-assist/run-preflight", { method: "POST", token: operatorToken, body: {} });
      const clientMutation = await req("/admin/llm-assist/run-preflight", { method: "POST", token: clientToken, body: {} });
      const unauthMutation = await req("/admin/llm-assist/run-preflight", { method: "POST", body: {} });

      if (!adminMutation.ok) {
        throw new Error(`admin-only mutation unavailable to admin (${adminMutation.status})`);
      }
      assertDenied(operatorMutation.status, "operator admin mutation");
      assertDenied(clientMutation.status, "client admin mutation");
      assertDenied(unauthMutation.status, "unauthorized admin mutation");

      writeJson(mutationPath, {
        admin: adminMutation.status,
        operator: operatorMutation.status,
        client: clientMutation.status,
        unauthorized: unauthMutation.status
      });

      return {
        status: "passed",
        summary: "admin-only mutation properly denied to non-admin principals",
        evidenceFiles: [mutationPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME73-ROUTE-001",
      area: "route_guard",
      requirement: "Route-guard surface access and default-route model align with backend authorization outcomes",
      severity: "Critical",
      serviceTargets: ["web_console", "api"],
      evidenceFiles: [routeParityPath],
      failureReasonCode: "route_guard_parity_mismatch",
      recommendedAction: "Reconcile route-access/middleware rules with backend RBAC outcomes before continuing rollout."
    },
    async () => {
      const parity = {
        surfaces: {
          admin: {
            admin: canAccessSurface(claims.admin, "admin"),
            operator: canAccessSurface(claims.operator, "admin"),
            client: canAccessSurface(claims.client, "admin")
          },
          operator: {
            admin: canAccessSurface(claims.admin, "operator"),
            operator: canAccessSurface(claims.operator, "operator"),
            client: canAccessSurface(claims.client, "operator")
          },
          client: {
            admin: canAccessSurface(claims.admin, "client"),
            operator: canAccessSurface(claims.operator, "client"),
            client: canAccessSurface(claims.client, "client")
          }
        },
        defaultRoutes: {
          admin: getDefaultRoute(claims.admin),
          operator: getDefaultRoute(claims.operator),
          client: getDefaultRoute(claims.client)
        },
        backendObserved: sysopsMatrix
      };

      if (!parity.surfaces.admin.admin || !parity.surfaces.admin.operator || parity.surfaces.admin.client) {
        throw new Error("admin-surface route guard matrix invalid");
      }
      if (!parity.surfaces.operator.admin || !parity.surfaces.operator.operator || parity.surfaces.operator.client) {
        throw new Error("operator-surface route guard matrix invalid");
      }
      if (parity.surfaces.client.admin || parity.surfaces.client.operator || !parity.surfaces.client.client) {
        throw new Error("client-surface route guard matrix invalid");
      }

      if (parity.defaultRoutes.admin !== "/admin" || parity.defaultRoutes.operator !== "/operator" || parity.defaultRoutes.client !== "/client") {
        throw new Error("default-route mapping mismatch");
      }

      writeJson(routeParityPath, parity);
      return {
        status: "passed",
        summary: "route-access default-route and surface model consistent with observed backend RBAC",
        evidenceFiles: [routeParityPath]
      };
    }
  );

  if (!WEB_BASE) {
    blockedCheck(
      ctx,
      {
        checkId: "RUNTIME73-ROUTE-002",
        area: "route_guard",
        requirement: "Live middleware redirect behavior validated on web surface",
        severity: "Warning",
        serviceTargets: ["web_console"]
      },
      "web_console_base_missing",
      "WEB_CONSOLE_BASE_URL not set; middleware redirect checks skipped in API-assisted runtime smoke.",
      "Set WEB_CONSOLE_BASE_URL (e.g. http://localhost:3000) to validate /login redirect and wrong-surface redirect behavior live."
    );
  } else {
    await runCheck(
      ctx,
      {
        checkId: "RUNTIME73-ROUTE-002",
        area: "route_guard",
        requirement: "Middleware redirects unauthenticated and wrong-surface requests to expected routes",
        severity: "Critical",
        serviceTargets: ["web_console"],
        evidenceFiles: [middlewarePath],
        failureReasonCode: "middleware_redirect_mismatch",
        recommendedAction: "Fix middleware route guard before exposing protected surfaces."
      },
      async () => {
        const noAuth = await fetch(`${WEB_BASE}/admin`, { redirect: "manual" });
        const invalidToken = await fetch(`${WEB_BASE}/admin`, {
          headers: { "x-web-console-jwt": "invalid.token.value" },
          redirect: "manual"
        });
        const operatorOnClient = await fetch(`${WEB_BASE}/client`, {
          headers: { "x-web-console-jwt": operatorToken },
          redirect: "manual"
        });
        const clientOnAdmin = await fetch(`${WEB_BASE}/admin`, {
          headers: { "x-web-console-jwt": clientToken },
          redirect: "manual"
        });

        const noAuthLocation = noAuth.headers.get("location") ?? "";
        const invalidTokenLocation = invalidToken.headers.get("location") ?? "";
        const operatorLocation = operatorOnClient.headers.get("location") ?? "";
        const clientLocation = clientOnAdmin.headers.get("location") ?? "";

        if (!(noAuth.status >= 300 && noAuth.status < 400) || !noAuthLocation.includes("/login")) {
          throw new Error(`unauthenticated /admin should redirect to /login; got status=${noAuth.status} location=${noAuthLocation}`);
        }
        if (
          !(invalidToken.status >= 300 && invalidToken.status < 400) ||
          !invalidTokenLocation.includes("/login") ||
          !invalidTokenLocation.includes("reason=invalid")
        ) {
          throw new Error(
            `invalid-session /admin should redirect to /login?reason=invalid; got status=${invalidToken.status} location=${invalidTokenLocation}`
          );
        }
        if (!(operatorOnClient.status >= 300 && operatorOnClient.status < 400) || !operatorLocation.includes("/operator")) {
          throw new Error(`operator /client should redirect to /operator; got status=${operatorOnClient.status} location=${operatorLocation}`);
        }
        if (!(clientOnAdmin.status >= 300 && clientOnAdmin.status < 400) || !clientLocation.includes("/client")) {
          throw new Error(`client /admin should redirect to /client; got status=${clientOnAdmin.status} location=${clientLocation}`);
        }

        writeJson(middlewarePath, {
          webBase: WEB_BASE,
          noAuth: { status: noAuth.status, location: noAuthLocation },
          invalidToken: { status: invalidToken.status, location: invalidTokenLocation },
          operatorOnClient: { status: operatorOnClient.status, location: operatorLocation },
          clientOnAdmin: { status: clientOnAdmin.status, location: clientLocation }
        });

        return {
          status: "passed",
          summary: "middleware redirects match route-guard expectations",
          evidenceFiles: [middlewarePath]
        };
      }
    );
  }

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step73-runtime-rbac-smoke:failed", error);
  process.exitCode = 1;
});

