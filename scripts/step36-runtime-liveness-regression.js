/* eslint-disable no-console */

const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";
const OPERATOR_EMAIL = process.env.STEP36_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP36_OPERATOR_PASSWORD ?? "OperatorPass123!";

function assert(condition, message) {
  if (!condition) throw new Error(message);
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
    json
  };
}

function unwrap(res, label) {
  if (!res.ok) throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.json)}`);
  return res.json?.data ?? res.json;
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
  assert(typeof data?.accessToken === "string", "operator login missing access token");
  return data.accessToken;
}

async function main() {
  const token = await loginOperator();
  const health = unwrap(await req("/health", { token }), "health");

  const worker = health?.runtime?.worker;
  const scheduler = health?.runtime?.scheduler;
  assert(worker && typeof worker === "object", "health.runtime.worker missing");
  assert(scheduler && typeof scheduler === "object", "health.runtime.scheduler missing");
  assert(typeof worker.status === "string", "health.runtime.worker.status missing");
  assert(typeof scheduler.status === "string", "health.runtime.scheduler.status missing");

  if (worker.alive === false || scheduler.alive === false) {
    assert(Array.isArray(health.reasonCodes), "reasonCodes missing when runtime not alive");
    assert(
      health.reasonCodes.includes("worker_heartbeat_stale") || health.reasonCodes.includes("scheduler_heartbeat_stale"),
      "runtime stale reason codes missing"
    );
  }

  console.log("step36-runtime-liveness-regression:ok", {
    status: health.status,
    runtimeSummary: health.summary?.runtime ?? null,
    workerStatus: worker.status,
    schedulerStatus: scheduler.status,
    reasonCodes: health.reasonCodes ?? []
  });
}

main().catch((error) => {
  console.error("step36-runtime-liveness-regression:failed", error);
  process.exitCode = 1;
});

