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

  const settings = unwrap(await req("/admin/llm-assist/runtime-settings", { token }), "runtime settings");
  assert(settings && typeof settings === "object", "runtime settings missing");

  const usage = unwrap(await req("/admin/llm-assist/usage", { token }), "usage");
  assert(usage && typeof usage === "object", "usage missing");

  const executions = unwrap(await req("/admin/llm-assist/executions?limit=10", { token }), "executions");
  assert(Array.isArray(executions), "executions should be an array");

  const preflight = unwrap(await req("/admin/llm-assist/run-preflight", { method: "POST", token, body: {} }), "run preflight");
  assert(Array.isArray(preflight?.checks), "preflight checks should be present");

  const disableRes = unwrap(await req("/admin/llm-assist/disable", { method: "POST", token, body: {} }), "disable live");
  assert(disableRes?.effective && typeof disableRes.effective === "object", "disable response missing effective settings");

  const enableRes = unwrap(await req("/admin/llm-assist/enable", { method: "POST", token, body: {} }), "enable live");
  assert(enableRes?.effective && typeof enableRes.effective === "object", "enable response missing effective settings");

  const killOn = unwrap(await req("/admin/llm-assist/kill-switch", { method: "POST", token, body: {} }), "open kill switch");
  assert(killOn?.effective && killOn.effective.killSwitchEnabled === true, "kill switch should be enabled");

  const killOff = unwrap(await req("/admin/llm-assist/clear-kill-switch", { method: "POST", token, body: {} }), "clear kill switch");
  assert(killOff?.effective && killOff.effective.killSwitchEnabled === false, "kill switch should be cleared");

  console.log("step33-llm-control-plane-runtime-admin-controls-and-production-verification:ok", {
    executionsCount: executions.length,
    usageWindow: usage.window,
    preflightStatus: preflight.status,
    effectiveMode: settings?.effective?.mode ?? "unknown"
  });
}

main().catch((error) => {
  console.error("step33-llm-control-plane-runtime-admin-controls-and-production-verification:failed", error);
  process.exitCode = 1;
});

