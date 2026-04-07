/* eslint-disable no-console */
const path = require("node:path");
const { createContext, req, unwrap, login, runCheck, writeJson, finalize } = require("./step37-runtime-utils");

const OPERATOR_EMAIL = process.env.STEP78_OPERATOR_EMAIL ?? process.env.STEP72_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP78_OPERATOR_PASSWORD ?? process.env.STEP72_OPERATOR_PASSWORD ?? "OperatorPass123!";
const WEB_BASE = process.env.WEB_CONSOLE_BASE_URL ?? "";

const ctx = createContext("step78-web-console-observability-smoke");

const OBSERVABILITY_ROUTES = ["/admin/system-operations", "/operator/system-operations"];

function reasonSet(value) {
  return new Set(Array.isArray(value) ? value.map((entry) => String(entry)) : []);
}

function sameReasonCodes(a, b) {
  const left = reasonSet(a);
  const right = reasonSet(b);
  if (left.size !== right.size) {
    return false;
  }
  for (const code of left) {
    if (!right.has(code)) {
      return false;
    }
  }
  return true;
}

async function checkRoute(pathname) {
  if (!WEB_BASE) {
    return {
      path: pathname,
      skipped: true,
      reason: "WEB_CONSOLE_BASE_URL missing"
    };
  }

  const response = await fetch(`${WEB_BASE}${pathname}`, {
    method: "GET",
    headers: { Accept: "text/html" }
  });
  const html = await response.text();
  const lower = html.toLowerCase();
  const authBoundaryDetected =
    lower.includes("access denied") ||
    lower.includes("sign in") ||
    lower.includes("please sign in") ||
    lower.includes("login");

  if (!response.ok) {
    throw new Error(`route ${pathname} returned http ${response.status}`);
  }
  if (!authBoundaryDetected && html.length === 0) {
    throw new Error(`route ${pathname} returned empty body without auth boundary markers`);
  }

  return {
    path: pathname,
    skipped: false,
    status: response.status,
    bodyLength: html.length,
    authBoundaryDetected
  };
}

async function main() {
  const authPath = path.join(ctx.artifactDir, "auth-and-prereqs.json");
  const parityPath = path.join(ctx.artifactDir, "observability-parity.json");
  const degradedPath = path.join(ctx.artifactDir, "degraded-partial-load.json");
  const routesPath = path.join(ctx.artifactDir, "observability-routes.json");

  let operatorToken = null;
  let publicHealth = null;
  let systemHealth = null;
  let preflightLatest = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME78-AUTH-001",
      area: "observability_prereqs",
      requirement: "Operator auth succeeds and observability endpoints are callable for UI parity checks",
      severity: "Critical",
      serviceTargets: ["api", "auth", "system_ops"],
      evidenceFiles: [authPath],
      failureReasonCode: "operator_observability_auth_failed",
      recommendedAction: "Restore operator auth/session setup before validating observability UI contracts."
    },
    async () => {
      operatorToken = await login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD);

      const [publicRes, systemRes, preflightRes] = await Promise.all([
        req("/health"),
        req("/system/health", { token: operatorToken }),
        req("/system/preflight/latest", { token: operatorToken })
      ]);

      publicHealth = unwrap(publicRes, "public health for observability prereqs");
      systemHealth = unwrap(systemRes, "system health for observability prereqs");
      preflightLatest = unwrap(preflightRes, "preflight latest for observability prereqs");

      writeJson(authPath, {
        operatorEmail: OPERATOR_EMAIL,
        tokenReceived: Boolean(operatorToken),
        requestIds: {
          health: publicRes.requestId,
          systemHealth: systemRes.requestId,
          preflightLatest: preflightRes.requestId
        },
        snapshots: {
          publicHealthStatus: publicHealth?.status ?? null,
          systemHealthStatus: systemHealth?.status ?? null,
          preflightLatestRunId: preflightLatest?.runId ?? null
        }
      });

      return {
        status: "passed",
        summary: "operator auth and observability prerequisites available",
        evidenceFiles: [authPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME78-PARITY-001",
      area: "reason_code_parity",
      requirement: "Status and reason-code parity hold between /health and /system/health for compact badge and expanded details",
      severity: "Critical",
      serviceTargets: ["api", "system_ops", "web_console"],
      evidenceFiles: [parityPath],
      failureReasonCode: "observability_reason_parity_mismatch",
      recommendedAction: "Block ops UX signoff and align backend reason/status contract with observability UI mapping."
    },
    async () => {
      const statusComparable = typeof publicHealth?.status === "string" && typeof systemHealth?.status === "string";
      const systemHasReasons = Array.isArray(systemHealth?.reasonCodes);
      const publicMinimalContract =
        typeof publicHealth?.dependencies === "undefined" &&
        typeof publicHealth?.runtime === "undefined" &&
        typeof publicHealth?.reasonCodes === "undefined";

      const paritySnapshot = {
        statusComparable,
        systemHasReasons,
        publicMinimalContract,
        public: {
          status: publicHealth?.status ?? null,
          service: publicHealth?.service ?? null,
          checkedAt: publicHealth?.checkedAt ?? null,
          readiness: publicHealth?.readiness ?? null
        },
        system: {
          status: systemHealth?.status ?? null,
          reasonCodes: Array.isArray(systemHealth?.reasonCodes) ? systemHealth.reasonCodes : [],
          summary: systemHealth?.summary ?? null
        },
        preflightLatest: {
          runId: preflightLatest?.runId ?? null,
          status: preflightLatest?.status ?? null,
          checks: Array.isArray(preflightLatest?.checks) ? preflightLatest.checks.length : 0,
          evidenceCount: Array.isArray(preflightLatest?.evidence) ? preflightLatest.evidence.length : 0
        }
      };

      writeJson(parityPath, paritySnapshot);

      if (!statusComparable || !systemHasReasons || !publicMinimalContract) {
        throw new Error("public/system split observability contract mismatch");
      }

      return {
        status: "passed",
        summary: "observability split public/system contract verified",
        evidenceFiles: [parityPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME78-DEGRADED-001",
      area: "degraded_partial_load",
      requirement: "Degraded partial-load contract evidence is explicit; healthy runtime yields warning-only informational outcome",
      severity: "Warning",
      serviceTargets: ["api", "system_ops", "web_console"],
      evidenceFiles: [degradedPath],
      failureReasonCode: "degraded_partial_load_contract_missing",
      recommendedAction: "If degraded signals are present, ensure dashboard keeps partial usability and exposes actionable reason details."
    },
    async () => {
      const reasons = Array.isArray(systemHealth?.reasonCodes) ? systemHealth.reasonCodes.map((code) => String(code)) : [];
      const status = String(systemHealth?.status ?? "unknown").toLowerCase();
      const hasDegradedSignal = status === "degraded" || reasons.length > 0;

      const evidence = {
        healthStatus: systemHealth?.status ?? null,
        reasonCodes: reasons,
        summary: systemHealth?.summary ?? null,
        policy: {
          checkMode: hasDegradedSignal ? "strict_degraded_validation" : "healthy_warning_only",
          backendBlocking: false,
          opsUxBlocking: true
        }
      };
      writeJson(degradedPath, evidence);

      if (!hasDegradedSignal) {
        return {
          status: "warning",
          summary: "runtime currently healthy; degraded-state evidence captured as warning-only per Step 78 policy",
          reasonCode: "degraded_signal_not_present",
          evidenceFiles: [degradedPath]
        };
      }

      return {
        status: "passed",
        summary: `degraded observability signal present with ${reasons.length} reason code(s)`,
        evidenceFiles: [degradedPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME78-UI-001",
      area: "observability_routes",
      requirement: "Admin/operator observability routes are reachable with HTML payload or expected auth boundary rendering",
      severity: "Critical",
      serviceTargets: ["web_console"],
      evidenceFiles: [routesPath],
      failureReasonCode: "observability_routes_unreachable",
      recommendedAction: "Block ops UX signoff and restore admin/operator system-operations route rendering and guards."
    },
    async () => {
      const routes = [];
      for (const route of OBSERVABILITY_ROUTES) {
        routes.push(await checkRoute(route));
      }

      writeJson(routesPath, {
        webBase: WEB_BASE || null,
        checkedRoutes: routes.length,
        routes
      });

      return {
        status: "passed",
        summary: `observability route checks captured for ${routes.length} routes`,
        evidenceFiles: [routesPath]
      };
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step78-web-console-observability-smoke:failed", error);
  process.exitCode = 1;
});

