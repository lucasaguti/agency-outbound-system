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

  assert(typeof health?.status === "string", "health missing top-level status");
  assert(typeof health?.checkedAt === "string", "health missing checkedAt");
  assert(health?.summary && typeof health.summary === "object", "health missing summary");

  for (const key of ["dependencies", "runtime", "queues", "operational"]) {
    assert(typeof health.summary?.[key] === "string", `health summary missing ${key}`);
  }

  assert(health?.runtime && typeof health.runtime === "object", "health missing runtime section");
  assert(typeof health.runtime?.api?.alive === "boolean", "health.runtime.api.alive missing");
  assert(typeof health.runtime?.worker?.alive === "boolean", "health.runtime.worker.alive missing");
  assert(typeof health.runtime?.scheduler?.alive === "boolean", "health.runtime.scheduler.alive missing");
  assert(Array.isArray(health?.reasonCodes), "health reasonCodes missing");

  console.log("step36-health-contract-test:ok", {
    status: health.status,
    summary: health.summary,
    reasonCodes: health.reasonCodes
  });
}

main().catch((error) => {
  console.error("step36-health-contract-test:failed", error);
  process.exitCode = 1;
});

