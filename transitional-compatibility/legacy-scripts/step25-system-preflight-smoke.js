/* eslint-disable no-console */

const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";
const OPERATOR_EMAIL = process.env.OPERATOR_EMAIL ?? "admin@agencyos.local";
const OPERATOR_PASSWORD = process.env.OPERATOR_PASSWORD ?? "OperatorPass123!";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function req(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  return {
    ok: response.ok,
    status: response.status,
    requestId: response.headers.get("x-request-id") ?? null,
    json
  };
}

function unwrap(res, label) {
  if (!res.ok) {
    throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.json)}`);
  }
  return res.json?.data;
}

async function loginOperator() {
  const response = await req("/auth/login", {
    method: "POST",
    body: {
      principalType: "operator",
      email: OPERATOR_EMAIL,
      password: OPERATOR_PASSWORD
    }
  });
  const data = unwrap(response, "operator login");
  assert(typeof data?.accessToken === "string", "operator login missing accessToken");
  return data.accessToken;
}

async function main() {
  const token = await loginOperator();

  const health = unwrap(await req("/system/health", { token }), "system health");
  assert(typeof health?.status === "string", "system health missing status");
  assert(health?.dependencies && typeof health.dependencies === "object", "system health missing dependencies");
  assert(health?.runtimes && typeof health.runtimes === "object", "system health missing runtimes");

  const run = unwrap(await req("/system/preflight/run", { method: "POST", token }), "run preflight");
  assert(typeof run?.runId === "string", "preflight run missing runId");
  assert(["passed", "warn", "failed"].includes(run?.status), "preflight run missing valid status");
  assert(Array.isArray(run?.checks) && run.checks.length > 0, "preflight run missing checks");

  const latest = unwrap(await req("/system/preflight/latest", { token }), "latest preflight");
  assert(latest?.runId === run.runId, "latest preflight runId mismatch");

  const history = unwrap(await req("/system/preflight/history?limit=5", { token }), "preflight history");
  assert(Array.isArray(history) && history.length > 0, "preflight history empty");
  assert(history.some((entry) => entry.runId === run.runId), "preflight run not present in history");

  const detail = unwrap(await req(`/system/preflight/${encodeURIComponent(run.runId)}`, { token }), "preflight detail");
  assert(detail?.runId === run.runId, "preflight detail runId mismatch");
  assert(Array.isArray(detail?.checks) && detail.checks.length > 0, "preflight detail checks missing");
  assert(Array.isArray(detail?.evidence) && detail.evidence.length > 0, "preflight detail evidence missing");

  const evidenceTimeline = unwrap(
    await req(`/event-ledger/timeline?entityType=system_preflight_run&entityId=${encodeURIComponent(run.runId)}&limit=20`, {
      token
    }),
    "event-ledger timeline"
  );
  assert(Array.isArray(evidenceTimeline) && evidenceTimeline.length > 0, "event-ledger timeline missing run evidence");

  const eventTypes = evidenceTimeline.map((event) => event.eventType);
  assert(eventTypes.includes("system.preflight.run_started"), "missing run_started evidence");
  assert(eventTypes.includes("system.preflight.run_completed"), "missing run_completed evidence");
  assert(eventTypes.includes("system.preflight.check_completed"), "missing check_completed evidence");

  console.log("step25-system-preflight:ok", {
    requestId: latest.requestId ?? null,
    runId: run.runId,
    runStatus: run.status,
    healthStatus: health.status,
    checksCount: run.checks.length,
    evidenceCount: evidenceTimeline.length
  });
}

main().catch((error) => {
  console.error("step25-system-preflight:failed", error);
  process.exitCode = 1;
});

